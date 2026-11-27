import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';

/**
 * Local dev plugin that serves `/api/backend` directly inside `npm run dev`
 * using the exact same serverless handler that deploys to Vercel.
 */
function localApiPlugin() {
  return {
    name: 'local-vercel-api-middleware',
    configureServer(server) {
      const syncEnv = () => {
        const env = loadEnv(server.config.mode, process.cwd(), '');
        Object.entries(env).forEach(([k, v]) => {
          if (v !== '' && (!process.env[k] || k.startsWith('CLOUDINARY_') || k.startsWith('FIREBASE_'))) {
            process.env[k] = v;
          }
        });
      };

      syncEnv();

      server.middlewares.use('/api/backend', async (req, res) => {
        syncEnv();
        let rawBody = '';
        req.on('data', (chunk) => {
          rawBody += chunk;
        });
        req.on('end', async () => {
          try {
            req.body = rawBody ? JSON.parse(rawBody) : {};
          } catch {
            req.body = {};
          }
          try {
            const mod = await import('./api/backend.js');
            await mod.default(req, res);
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: err.message || 'Local API middleware error.' }));
          }
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    localApiPlugin(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.js',
      registerType: 'prompt',
      injectRegister: false, // Registered explicitly via PwaContext for safe update handling
      includeAssets: [
        'sjski-logo.png',
        'offline.html',
        'icons/icon-192.png',
        'icons/icon-512.png',
        'icons/icon-maskable-192.png',
        'icons/icon-maskable-512.png',
        'icons/apple-touch-icon.png',
      ],
      manifest: {
        name: 'Batch 2023 - Our Memories',
        short_name: 'Batch 2023',
        description:
          'A digital yearbook preserving the memories, friendships, and unforgettable moments of Saint Joseph School of Kiangan Inc. Batch 2023.',
        theme_color: '#1E3A8A',
        background_color: '#F8FAFC',
        display: 'standalone',
        orientation: 'natural',
        start_url: '/',
        scope: '/',
        id: '/',
        categories: ['photo', 'education', 'lifestyle'],
        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-maskable-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: '/icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        shortcuts: [
          {
            name: 'Browse Memories',
            short_name: 'Memories',
            url: '/memories',
            icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }],
          },
          {
            name: 'View Albums',
            short_name: 'Albums',
            url: '/albums',
            icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }],
          },
          {
            name: 'Submit a Photo',
            short_name: 'Upload',
            url: '/dashboard/upload',
            icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }],
          },
        ],
      },
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
      devOptions: {
        enabled: false, // Keep dev fast & clean; test SW via `npm run build && npm run preview`
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          motion: ['framer-motion', 'lucide-react'],
          firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore', 'firebase/app-check'],
        },
      },
    },
  },
  test: {
    environment: 'node',
    globals: true,
    include: ['src/**/*.test.{js,jsx}', 'tests/**/*.test.{js,mjs}'],
    exclude: ['tests/security/**', 'node_modules/**'],
  },
});
