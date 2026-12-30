import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { existsSync } from 'node:fs';
import { tracks } from './frontend/src/data/ielts.js';
import { moduleGroups, modulesFor } from './frontend/src/data/modules.js';

if (existsSync('.env')) process.loadEnvFile('.env');
const connected = Boolean(process.env.DATABASE_URL || process.env.ALL_DATABASE_URL || process.env.QB_DATABASE_URL);

// Static deployments need an index for each direct URL, including bookmarked practice modules.
const routeIndexes = {
  name: '9bandielts-route-indexes',
  enforce: 'post',
  generateBundle(_, bundle) {
    const routes = new Set(['apexpanel', 'dashboard', 'study-plan', 'resources', 'support']);
    for (const { id } of moduleGroups) {
      if (id !== 'tools') routes.add(`practice/${id}`);
      for (const track of tracks) {
        for (const item of modulesFor(id, track)) routes.add(`practice/${id}/${item.id}`);
      }
    }
    for (const route of routes) {
      this.emitFile({ type: 'asset', fileName: `${route}/index.html`, source: bundle['index.html'].source });
    }
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), routeIndexes, {
    name: '9bandielts-api',
    async configureServer(server) {
      const { default: express } = await import('express');
      const { createApi } = await import('./backend/api.js');
      const app = express();
      app.use('/api', createApi());
      server.middlewares.use(app);
    },
  }],
  define: { __LOCAL_PREVIEW__: JSON.stringify(!connected) },
  publicDir: 'frontend/public',
  server: {
    host: '127.0.0.1',
    port: 5199,
    strictPort: true,
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.storage/**'] },
  },
});
