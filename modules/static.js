import { readFile } from 'node:fs/promises';
import path from 'node:path';

const PUBLIC_DIR = path.join(import.meta.dirname, '..', 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const NOT_FOUND_PAGE = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Not Found | Maets</title>
  <meta name="theme-color" content="#0C0D10">
  <script>
    (() => {
      let t = null;
      try { t = localStorage.getItem('maets-theme'); } catch {}
      if (t !== 'light' && t !== 'dark') {
        t = window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
      }
      document.documentElement.dataset.theme = t;
      document.documentElement.style.colorScheme = t;
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'light' ? '#F4EEE2' : '#0C0D10');
    })();
  </script>
  <link rel="icon" href="/img/favicon.png">
  <link rel="stylesheet" href="/style.css">
</head>
<body class="not-found">
  <main>
    <img src="/img/logo-96.png" alt="" width="64" height="64">
    <h1>Not Found</h1>
    <p>There is no page at this address.</p>
    <a class="btn btn-primary" href="/">Back to the collection</a>
  </main>
</body>
</html>`;

// Returns true if a file was sent, false if there is no such file.
export async function serveStatic(pathname, res) {
  let fileName;
  try {
    fileName = pathname === '/' ? 'index.html' : decodeURIComponent(pathname);
  } catch {
    return false;
  }

  const filePath = path.join(PUBLIC_DIR, fileName);

  // Blocks requests like /../data/games.json from leaving the public folder.
  if (!filePath.startsWith(PUBLIC_DIR + path.sep)) {
    return false;
  }

  let content;
  try {
    content = await readFile(filePath);
  } catch (err) {
    if (err.code === 'ENOENT' || err.code === 'EISDIR') {
      return false;
    }
    throw err;
  }

  const type = MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': type });
  res.end(content);
  return true;
}

export function sendNotFoundPage(res) {
  res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(NOT_FOUND_PAGE);
}
