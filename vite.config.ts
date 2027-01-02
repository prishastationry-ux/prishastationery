import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

function fastLucidePlugin(): Plugin {
  let exportMap: Record<string, {exp: string; target: string}> | null = null;
  const getMap = () => {
    if (exportMap) return exportMap;
    exportMap = {};
    try {
      const barrelPath = path.resolve(__dirname, 'node_modules/lucide-react/dist/esm/lucide-react.js');
      const src = fs.readFileSync(barrelPath, 'utf8');
      const re = /export\s*\{([^}]+)\}\s*from\s*["'](\.[^"']+)["']/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(src))) {
        const target = `lucide-react/dist/esm/${m[2].replace(/^\.\//, '')}`;
        for (const part of m[1].split(',')) {
          const asMatch = part.trim().match(/^(\w+)\s+as\s+(\w+)$/);
          if (asMatch) exportMap[asMatch[2]] = {exp: asMatch[1], target};
        }
      }
    } catch {
      exportMap = {};
    }
    return exportMap;
  };

  return {
    name: 'fast-lucide-imports',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (!id.includes('/src/') || !code.includes('lucide-react')) return null;
      const map = getMap();
      if (Object.keys(map).length === 0) return null;

      let changed = false;
      const replaced = code.replace(
        /import\s*\{([^}]+)\}\s*from\s*['"]lucide-react['"]\s*;?/g,
        (full, specifiers: string) => {
          const lines: string[] = [];
          const typeOnly: string[] = [];
          const fallback: string[] = [];
          for (const rawPart of specifiers.split(',')) {
            const part = rawPart.trim();
            if (!part) continue;
            if (part.startsWith('type ')) {
              typeOnly.push(part.slice(5).trim());
              continue;
            }
            const aliasMatch = part.match(/^(\w+)\s+as\s+(\w+)$/);
            const origName = aliasMatch ? aliasMatch[1] : part;
            const localName = aliasMatch ? aliasMatch[2] : part;
            const entry = map[origName];
            if (entry) {
              lines.push(`import { ${entry.exp} as ${localName} } from '${entry.target}';`);
            } else if (origName === 'LucideIcon' || origName === 'LucideProps' || origName === 'IconNode') {
              typeOnly.push(part);
            } else {
              fallback.push(part);
            }
          }
          if (fallback.length > 0 && lines.length === 0 && typeOnly.length === 0) return full;
          changed = true;
          if (typeOnly.length > 0) {
            lines.push(`import type { ${typeOnly.join(', ')} } from 'lucide-react';`);
          }
          if (fallback.length > 0) {
            lines.push(`import { ${fallback.join(', ')} } from 'lucide-react';`);
          }
          return lines.join('\n');
        }
      );
      return changed ? {code: replaced, map: null} : null;
    },
  };
}

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      fastLucidePlugin(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'icon.svg'],
        manifest: {
          id: '/',
          name: 'PRISHA STATIONERY & ONLINE SERVICES',
          short_name: 'PrishaStation',
          description: 'PRISHA STATIONERY & ONLINE SERVICES - Tharad. સ્કૂલ સ્ટેશનરી, નોટબુક હોલસેલ ભાવે, આધાર-પાન કાર્ડ, ઝેરોક્ષ અને લેમિનેશન.',
          theme_color: '#ea580c',
          background_color: '#ffffff',
          display: 'standalone',
          start_url: '/',
          scope: '/',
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
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          mode: 'development',
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          globIgnores: ['**/assets/aistudio/**'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      target: 'es2020',
      minify: 'esbuild' as const,
      sourcemap: false,
      reportCompressedSize: false,
      chunkSizeWarningLimit: 3000,
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom'],
            'vendor-firebase': ['firebase/app', 'firebase/auth', 'firebase/firestore'],
            'vendor-excel': ['xlsx'],
            'vendor-pdf': ['jspdf', 'html2canvas'],
            'vendor-utils': ['motion', 'qrcode'],
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: false,
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
