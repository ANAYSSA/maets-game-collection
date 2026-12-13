import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const SEED_FILE = fileURLToPath(new URL('../data/games.json', import.meta.url));
const DATA_FILE = process.env.VERCEL ? path.join('/tmp', 'maets-games.json') : SEED_FILE;

async function readGames() {
  let text;

  try {
    text = await readFile(DATA_FILE, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') {
      if (process.env.VERCEL) {
        await copyFile(SEED_FILE, DATA_FILE);
        text = await readFile(DATA_FILE, 'utf8');
        return JSON.parse(text);
      }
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
