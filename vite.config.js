import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * Omit dist/_redirects from build output so Cloudflare Workers Static Assets
 * never triggers error 100324 (infinite loop on `/* /index.html 200`).
 * - Cloudflare Workers handles SPA routing via wrangler.jsonc (`not_found_handling`).
 * - Netlify handles SPA routing via netlify.toml (`[[redirects]]`).
 * - public/_redirects stays untouched in source.
 */
function omitDistRedirects() {
  return {
    name: 'omit-dist-redirects',
    closeBundle() {
      const target = path.resolve(process.cwd(), 'dist', '_redirects');
      if (fs.existsSync(target)) {
        fs.unlinkSync(target);
      }
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    omitDistRedirects(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.js',
      registerType: 'prompt',
      manifest: {
        id: '/',
        name: 'G12',
        short_name: 'G12',
        description: 'منصة G12 لإدارة الكورسات التدريبية والأنظمة الغذائية',
        lang: 'ar',
        dir: 'rtl',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#09090B',
        theme_color: '#09090B',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
        shortcuts: [
          {
            name: 'الكورس التدريبي',
            short_name: 'الكورس',
            url: '/app/workout',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }],
          },
          {
            name: 'النظام الغذائي والمكملات',
            short_name: 'الغذاء',
            url: '/app/diet',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }],
          },
        ],
      },
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,png,svg,ico,woff2}'],
        globIgnores: ['**/AdminDashboard-*.js'],
        manifestTransforms: [
          async (manifestEntries) => {
            const seen = new Set();
            const manifest = [];
            for (const entry of manifestEntries) {
              // Rewrite `index.html` -> `/` so Cloudflare Workers serves 200 OK
              // directly instead of a 307 redirect (/index.html -> /), which
              // triggers "Response served by service worker has redirections" in iOS Safari.
              const url =
                entry.url === 'index.html' || entry.url === '/index.html'
                  ? '/'
                  : entry.url;
              if (seen.has(url)) continue;
              seen.add(url);
              manifest.push({ ...entry, url });
            }
            return { manifest, warnings: [] };
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  build: {
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'supabase-vendor': ['@supabase/supabase-js'],
        },
      },
    },
  },
});
