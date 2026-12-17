import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SEED_FILE = fileURLToPath(new URL('../data/games.json', import.meta.url));
const DATA_FILE = process.env.VERCEL ? path.join('/tmp', 'maets-games.json') : SEED_FILE;

export async function findAll() {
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
      await saveAll([]);
      return [];
    }
    throw err;
  }

  // Corrupt JSON must raise an error so broken edits never overwrite stored data.
  try {
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) {
      throw new Error(`${DATA_FILE} must contain a JSON array`);
    }
    return parsed;
  } catch {
    throw new Error(`${DATA_FILE} contains invalid JSON`);
  }
}

export async function saveAll(games) {
  await mkdir(path.dirname(DATA_FILE), { recursive: true });
  await writeFile(DATA_FILE, `${JSON.stringify(games, null, 2)}\n`);
}

export async function findById(id) {
  const games = await findAll();
  return games.find((game) => game.id === id) || null;
}

export async function insert(game) {
  const games = await findAll();
  games.push(game);
  await saveAll(games);
  return game;
}

export async function updateById(id, updatedGame) {
  const games = await findAll();
  const index = games.findIndex((game) => game.id === id);
  if (index === -1) return null;

  games[index] = updatedGame;
  await saveAll(games);
  return updatedGame;
}

export async function deleteById(id) {
  const games = await findAll();
  const index = games.findIndex((game) => game.id === id);
  if (index === -1) return false;

  games.splice(index, 1);
  await saveAll(games);
  return true;
}
