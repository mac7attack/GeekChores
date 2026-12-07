import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { initDatabase } from './db.js';
import { authRouter } from './routes/auth.js';
import { usersRouter } from './routes/users.js';
import { choresRouter } from './routes/chores.js';
import { shopRouter } from './routes/shop.js';
import { forgeRouter } from './routes/forge.js';
import { adminRouter, themesRouter, uploadsRouter } from './routes/admin.js';

initDatabase();

const app = express();
const PORT = Number(process.env.PORT) || 8080;

app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

// Health endpoint for Docker & Cloudflare monitoring
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', app: 'GeekChores', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/chores', choresRouter);
app.use('/api/shop', shopRouter);
app.use('/api/forge', forgeRouter);
app.use('/api/themes', themesRouter);
app.use('/api/admin', adminRouter);
app.use('/api/uploads', uploadsRouter);

// Serve built React frontend
const clientDist = path.resolve(process.cwd(), 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) {
      next();
      return;
    }
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Error handler (including multer file-size/type errors)
app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error('[GeekChores Error]', err.message);
    res.status(400).json({ error: err.message || 'Unexpected server error.' });
  }
);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`GeekChores Starfarer Server online at http://0.0.0.0:${PORT}`);
});
