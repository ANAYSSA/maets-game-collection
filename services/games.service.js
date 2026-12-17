import { randomUUID } from 'node:crypto';
import * as gamesRepository from '../repositories/games.repository.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateMergedGame } from '../middleware/validateGame.js';

function isDuplicate(games, title, platform, excludeId = null) {
  const targetTitle = title.trim().toLowerCase();
  const targetPlatform = platform.trim().toLowerCase();

  return games.some(
    (game) =>
      game.id !== excludeId &&
      game.title.trim().toLowerCase() === targetTitle &&
      game.platform.trim().toLowerCase() === targetPlatform
  );
}

function compareGames(a, b, sort, order) {
  const dir = order === 'asc' ? 1 : -1;

  if (sort === 'title') {
    return a.title.localeCompare(b.title) * dir;
  }

  if (sort === 'releaseYear') {
    return (a.releaseYear - b.releaseYear) * dir || a.title.localeCompare(b.title);
  }

  if (sort === 'hoursPlayed') {
    return (a.hoursPlayed - b.hoursPlayed) * dir || a.title.localeCompare(b.title);
  }

  if (sort === 'rating') {
    if (a.rating === null && b.rating === null) return a.title.localeCompare(b.title);
    if (a.rating === null) return 1;
    if (b.rating === null) return -1;
    return (a.rating - b.rating) * dir || a.title.localeCompare(b.title);
  }

  return (new Date(a.addedAt) - new Date(b.addedAt)) * dir || a.title.localeCompare(b.title);
}

export async function listGames({ platform, genre, status, search, sort, order, page, limit }) {
  let games = await gamesRepository.findAll();

  if (platform) {
    const needle = platform.toLowerCase();
    games = games.filter((game) => game.platform.toLowerCase() === needle);
  }

  if (genre) {
    const needle = genre.toLowerCase();
    games = games.filter((game) => game.genres.some((item) => item.toLowerCase() === needle));
  }

  if (status) {
    const needle = status.toLowerCase();
    games = games.filter((game) => game.status.toLowerCase() === needle);
  }

  if (search) {
    const needle = search.toLowerCase();
    games = games.filter(
      (game) =>
        game.title.toLowerCase().includes(needle) ||
        game.developer.toLowerCase().includes(needle) ||
        game.genres.some((item) => item.toLowerCase().includes(needle))
    );
  }

  games = [...games].sort((a, b) => compareGames(a, b, sort, order));

  const totalItems = games.length;
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);
  const start = (page - 1) * limit;
  const data = games.slice(start, start + limit);

  return {
    data,
    pagination: {
      page,
      limit,
      totalItems,
      totalPages,
    },
  };
}

export async function getStats() {
  const games = await gamesRepository.findAll();
  const completedGames = games.filter((game) => game.status === 'completed').length;
  const totalHours = Math.round(games.reduce((sum, game) => sum + game.hoursPlayed, 0) * 10) / 10;
  const rated = games.filter((game) => game.rating !== null);
  const averageRating = rated.length > 0
    ? Number((rated.reduce((sum, game) => sum + game.rating, 0) / rated.length).toFixed(1))
    : null;
  const genres = [...new Set(games.flatMap((game) => game.genres))].sort();
  const nowPlaying = games
    .filter((game) => game.status === 'playing')
    .sort((a, b) => new Date(b.addedAt) - new Date(a.addedAt));
  const backlog = games.filter((game) => game.status === 'backlog');

  return {
    totalGames: games.length,
    completedGames,
    totalHours,
    averageRating,
    genres,
    nowPlaying,
    backlog,
  };
}

export async function getGameById(id) {
  const game = await gamesRepository.findById(id);
  if (!game) {
    throw new AppError(404, 'Not Found', `Game with ID ${id} does not exist`);
  }
  return game;
}

export async function createGame(data) {
  const games = await gamesRepository.findAll();

  if (isDuplicate(games, data.title, data.platform)) {
    throw new AppError(
      409,
      'Conflict',
      `Game "${data.title}" on ${data.platform} already exists in the collection`
    );
  }

  const game = {
    id: randomUUID(),
    ...data,
    addedAt: new Date().toISOString(),
  };

  return gamesRepository.insert(game);
}

export async function replaceGame(id, data) {
  const games = await gamesRepository.findAll();
  const existing = games.find((game) => game.id === id);

  if (!existing) {
    throw new AppError(404, 'Not Found', `Game with ID ${id} does not exist`);
  }

  if (isDuplicate(games, data.title, data.platform, id)) {
    throw new AppError(
      409,
      'Conflict',
      `Game "${data.title}" on ${data.platform} already exists in the collection`
    );
  }

  const updated = {
    id: existing.id,
    ...data,
    addedAt: existing.addedAt,
  };

  return gamesRepository.updateById(id, updated);
}

export async function patchGame(id, patchData) {
  const games = await gamesRepository.findAll();
  const existing = games.find((game) => game.id === id);

  if (!existing) {
    throw new AppError(404, 'Not Found', `Game with ID ${id} does not exist`);
  }

  const merged = {
    ...existing,
    ...patchData,
    id: existing.id,
    addedAt: existing.addedAt,
  };

  const details = validateMergedGame(merged);
  if (details.length > 0) {
    throw new AppError(400, 'Validation failed', 'Updated record violates validation rules', { details });
  }

  if (isDuplicate(games, merged.title, merged.platform, id)) {
    throw new AppError(
      409,
      'Conflict',
      `Game "${merged.title}" on ${merged.platform} already exists in the collection`
    );
  }

  return gamesRepository.updateById(id, merged);
}

export async function deleteGame(id) {
  const removed = await gamesRepository.deleteById(id);
  if (!removed) {
    throw new AppError(404, 'Not Found', `Game with ID ${id} does not exist`);
  }
}
