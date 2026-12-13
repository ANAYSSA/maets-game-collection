import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const DATA_FILE = path.join(import.meta.dirname, '..', 'data', 'games.json');

async function readGames() {
  let text;

  try {
    text = await readFile(DATA_FILE, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') {
      await saveGames([]);
      return [];
    }
    throw err;
  }

  // A broken file should surface as a 500, not silently wipe the collection.
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${DATA_FILE} contains invalid JSON`);
  }
}

async function saveGames(games) {
  await mkdir(path.dirname(DATA_FILE), { recursive: true });
  await writeFile(DATA_FILE, JSON.stringify(games, null, 2));
}

export async function getAll() {
  return readGames();
}

export async function getById(id) {
  const games = await readGames();
  return games.find((game) => game.id === id);
}

export async function create(data) {
  const games = await readGames();
  const game = {
    id: randomUUID(),
    ...data,
    addedAt: new Date().toISOString(),
  };

  games.push(game);
  await saveGames(games);
  return game;
}
