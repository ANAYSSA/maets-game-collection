import express from 'express';
import path from 'node:path';
import { logger } from './middleware/logger.js';
import gamesRouter from './routes/games.routes.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

const PUBLIC_DIR = path.join(import.meta.dirname, 'public');

const app = express();

app.use(logger);
app.use(express.json({ limit: '100kb' }));
app.use('/api/games', gamesRouter);
app.use(express.static(PUBLIC_DIR));
app.use(notFound);
app.use(errorHandler);

export default app;
