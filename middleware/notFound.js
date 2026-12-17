import path from 'node:path';

const NOT_FOUND_PAGE = path.join(import.meta.dirname, '..', 'public', '404.html');

export function notFound(req, res) {
  if (req.path === '/api' || req.path.startsWith('/api/')) {
    return res.status(404).json({
      error: 'Not Found',
      message: `Route ${req.path} does not exist`,
      requestId: req.requestId || 'unknown',
    });
  }

  return res.status(404).sendFile(NOT_FOUND_PAGE);
}
