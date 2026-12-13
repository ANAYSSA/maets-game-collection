import { getAll, getById, create } from './storage.js';
import { validateGame, toGame } from './validation.js';
import { sendJson, sendError, readBody, BodyError } from './http-helpers.js';
import { serveStatic, sendNotFoundPage } from './static.js';

const FILTER_FIELDS = ['platform', 'genre', 'status'];

export async function handleRequest(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const pathname = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;

  if (pathname === '/api/games') {
    if (req.method === 'GET') return listGames(url.searchParams, res);
    if (req.method === 'POST') return createGame(req, res);
    return sendError(res, 405, `Method ${req.method} is not allowed on ${pathname}`, { Allow: 'GET, POST' });
  }

  if (pathname.startsWith('/api/games/')) {
    const id = pathname.slice('/api/games/'.length);
    if (!id.includes('/')) {
      if (req.method === 'GET') return showGame(id, res);
      return sendError(res, 405, `Method ${req.method} is not allowed on ${pathname}`, { Allow: 'GET' });
    }
  }

  if (pathname === '/api' || pathname.startsWith('/api/')) {
    return sendError(res, 404, `Route ${pathname} not found`);
  }

  if (req.method === 'GET' && (await serveStatic(pathname, res))) {
    return;
  }

  sendNotFoundPage(res);
}

async function listGames(searchParams, res) {
  let games = await getAll();

  for (const field of FILTER_FIELDS) {
    const value = searchParams.get(field)?.trim().toLowerCase();
    if (!value) continue;

    games = games.filter((game) => {
      if (field === 'genre') {
        return game.genres.some((genre) => genre.toLowerCase() === value);
      }
      return String(game[field]).toLowerCase() === value;
    });
  }

  const query = searchParams.get('q')?.trim().toLowerCase();
  if (query) {
    games = games.filter((game) =>
      game.title.toLowerCase().includes(query) ||
      game.developer.toLowerCase().includes(query) ||
      game.genres.some((genre) => genre.toLowerCase().includes(query))
    );
  }

  sendJson(res, 200, games);
}

async function showGame(id, res) {
  const game = await getById(id);

  if (!game) {
    return sendError(res, 404, `Game with id ${id} not found`);
  }
  sendJson(res, 200, game);
}

async function createGame(req, res) {
  let body;
  try {
    body = await readBody(req);
  } catch (err) {
    if (err instanceof BodyError) return sendError(res, 400, err.message);
    throw err;
  }

  const errors = validateGame(body);
  if (errors.length > 0) {
    return sendError(res, 400, errors.join('; '));
  }

  const game = await create(toGame(body));
  sendJson(res, 201, game);
}
