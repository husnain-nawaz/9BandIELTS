import express from 'express';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApi } from './backend/api.js';

if (existsSync('.env')) process.loadEnvFile('.env');
const dist = fileURLToPath(new URL('./dist/', import.meta.url));
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  next();
});
app.use('/api', createApi());
app.use(express.static(dist, { redirect: false }));
app.get('/{*path}', (req, res) => res.sendFile(path.join(dist, 'index.html')));
app.listen(Number(process.env.PORT || 3000), () => console.log('9BandIELTS server ready'));
