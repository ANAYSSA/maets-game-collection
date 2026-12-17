import { randomUUID } from 'node:crypto';
import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const LOG_DIR = path.join(import.meta.dirname, '..', 'logs');
const LOG_FILE = path.join(LOG_DIR, 'requests.log');
const IS_VERCEL = Boolean(process.env.VERCEL);

if (!IS_VERCEL) {
  await mkdir(LOG_DIR, { recursive: true });
}

export function logger(req, res, next) {
  const start = Date.now();
  req.requestId = randomUUID().slice(0, 8);
  res.setHeader('X-Request-Id', req.requestId);

  res.on('finish', () => {
    const time = new Date().toISOString();
    const line = `[${time}] [${req.requestId}] ${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`;

    console.log(line);
    if (!IS_VERCEL) {
      appendFile(LOG_FILE, `${line}\n`).catch((err) => {
        console.error('Could not write to requests.log:', err.message);
      });
    }
  });

  next();
}
