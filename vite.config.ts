import { landingBuild } from './scripts/landing-build';
import { fileURLToPath, URL } from 'node:url';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { defineConfig } from 'vite';
import { configDefaults } from 'vitest/config';
import vue from '@vitejs/plugin-vue';
import { VitePWA } from 'vite-plugin-pwa';

function workerScript(file: string) {
  const contents = readFileSync(new URL(`./public/${file}`, import.meta.url));
  const version = createHash('sha256').update(contents).digest('hex').slice(0, 12);
  return `/${file}?v=${version}`;
}

const web = defineConfig({
  define: {
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(
      JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version,
    ),
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/echarts/') || id.includes('\\node_modules\\echarts\\')) {
            return 'analytics-charts';
          }
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    fs: {
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.local/**'],
    },
    watch: {
      ignored: ['**/qa/**', '**/.local/**'],
    },
  },
  test: {
    exclude: [...configDefaults.exclude, '**/.local/**'],
  },
  plugins: [
    vue(),
    landingBuild(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Траектория',
        short_name: 'Траектория',
        description: 'Личные записи о состоянии, действиях и важных событиях',
        theme_color: '#102d2c',
        background_color: '#f3f1eb',
        display: 'standalone',
        id: '/',
        scope: '/',
        start_url: '/today',
        lang: 'ru',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        importScripts: [workerScript('public-update.js')],
        clientsClaim: true,
        skipWaiting: false,
        cleanupOutdatedCaches: true,
        navigateFallback: '/diary.html',
        navigateFallbackDenylist: [/^\/api(?:\/|$)/, /^\/assets(?:\/|$)/, /^\/guide\.html(?:\?|$)/],
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'],
        globIgnores: ['**/analytics-charts-*.js'],
        runtimeCaching: [
          {
            urlPattern: /\/assets\/analytics-charts-[\w-]+\.js$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'trajectory-analytics',
              expiration: { maxEntries: 2 },
            },
          },
        ],
      },
    }),
  ],
});

// Isolated storage rehearsal only. Never inherit a deployment's cloud credentials.
export default defineConfig(({ mode }) => {
  if (mode !== 'native') {
    return web;
  }
  return {
    ...web,
    envDir: false,
    envPrefix: 'TRAJECTORY_NATIVE_PREVIEW_',
    build: { ...web.build, outDir: '.local/native-preview' },
    plugins: [vue(), VitePWA({ disable: true })],
  };
});
