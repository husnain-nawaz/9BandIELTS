import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');
const connected = Boolean(process.env.DATABASE_URL || process.env.ALL_DATABASE_URL || process.env.QB_DATABASE_URL);

export default defineConfig({
  plugins: [react(), tailwindcss(), {
    name: '9bandielts-api',
    async configureServer(server) {
      if (!connected) return;
      const { default: express } = await import('express');
      const { createApi } = await import('./backend/api.js');
      const app = express();
      app.use('/api', createApi());
      server.middlewares.use(app);
    },
  }],
  define: { __LOCAL_PREVIEW__: JSON.stringify(!connected) },
  publicDir: 'frontend/public',
  server: { host: '127.0.0.1', port: 5199, strictPort: true },
});
