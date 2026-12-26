import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import multer from 'multer';
import { initDatabase } from './db.js';
import { authRouter } from './routes/auth.js';
import { usersRouter } from './routes/users.js';
import { choresRouter } from './routes/chores.js';
import { shopRouter } from './routes/shop.js';
import { forgeRouter } from './routes/forge.js';
import { backfillEarnings } from './progress.js';
import { questsRouter } from './routes/quests.js';
import { allowanceRouter } from './routes/allowance.js';
import { arcadeRouter } from './routes/arcade.js';
import { adminRouter, themesRouter, uploadsRouter } from './routes/admin.js';

initDatabase();
backfillEarnings();

const app = express();
const PORT = Number(process.env.PORT) || 8080;

app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        styleSrc: ["'self'", "'unsafe-inline'"],
        frameAncestors: ["'none'"],
        // Also used over plain http at http://localhost.
        upgradeInsecureRequests: null,
      },
    },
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
app.use('/api/quests', questsRouter);
app.use('/api/allowance', allowanceRouter);
app.use('/api/arcade', arcadeRouter);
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

// Error handler. Only messages meant for people leave the server.
app.use(
  (
    err: Error & { status?: number; expose?: boolean },
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error('[GeekChores Error]', err.message);
    if (err instanceof multer.MulterError || err.message.startsWith('Only JPEG')) {
      res.status(400).json({ error: (err as multer.MulterError).code === 'LIMIT_FILE_SIZE' ? 'That photo is too large (8 MB at most).' : err.message });
      return;
    }
    const status = err.expose && err.status ? err.status : 500;
    res.status(status).json({ error: status === 500 ? 'Something went wrong on the server.' : 'That request could not be read.' });
  }
);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`GeekChores Starfarer Server online at http://0.0.0.0:${PORT}`);
});
