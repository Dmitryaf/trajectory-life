import { build, type Plugin } from 'vite';
import vue from '@vitejs/plugin-vue';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createMemoryHistory, createRouter } from 'vue-router';

// Render only the public Vue view, without starting the diary, auth or storage.
export function landingBuild(): Plugin {
  return {
    name: 'trajectory-public-page',
    apply: 'build',
    enforce: 'post',
    async writeBundle(options, bundle) {
      if (!options.dir || !bundle['index.html']) return;
      const dist = options.dir;
      const temp = await mkdtemp(resolve('node_modules/.trajectory-'));
      try {
        await build({
          configFile: false,
          publicDir: false,
          logLevel: 'error',
          plugins: [vue()],
          resolve: { alias: { '@': resolve('src') } },
          build: {
            ssr: 'src/views/LandingView.vue',
            outDir: temp,
            emptyOutDir: false,
            rollupOptions: { output: { entryFileNames: 'page.mjs' } },
          },
        });
        const { default: landing } = await import(pathToFileURL(resolve(temp, 'page.mjs')).href);
        const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:pathMatch(.*)*', component: landing }] });
        const app = createSSRApp(landing).use(router);
        await router.push('/');
        await router.isReady();
        const content = await renderToString(app);
        const css = Object.keys(bundle)
          .filter((file) => file.endsWith('.css') && /\/(LandingView|ActionButton|BrandMark)-/.test(file))
          .map((file) => '<link rel="stylesheet" href="/' + file + '" />')
          .join('\n');
        const file = resolve(dist, 'index.html');
        const shell = await readFile(file, 'utf8');
        await writeFile(resolve(dist, 'diary.html'), shell.replace('</head>', '<meta name="robots" content="noindex" /></head>'));
        const schema = {
          '@context': 'https://schema.org',
          '@type': 'WebApplication',
          name: 'Траектория',
          alternateName: 'Trajectory Life',
          description: 'Личный дневник с записями дня, ориентирами, обзорами недели и месяца и поиском по истории.',
          url: 'https://trajectory-life.ru/',
          applicationCategory: 'LifestyleApplication',
          operatingSystem: 'Web',
          inLanguage: 'ru',
          image: 'https://trajectory-life.ru/diary-at-dusk.jpg',
        };
        const page = shell
          .replace(
            '</head>',
            css +
              '<link rel="canonical" href="https://trajectory-life.ru/" /><script type="application/ld+json">' +
              JSON.stringify(schema) +
              '</script></head>',
          )
          .replace(
            /<main class="startup-screen"[\s\S]*?<\/main>/,
            () =>
              content + '<div class="landing-retry"><span id="startup-status" role="status"></span> <a href="">Обновить страницу</a></div>',
          );
        if (!page.includes('id="landing-title"')) throw new Error('Public landing did not render');
        await writeFile(file, page);
      } finally {
        await rm(temp, { recursive: true, force: true });
      }
    },
  };
}
