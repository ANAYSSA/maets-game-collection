import * as gamesService from '../services/games.service.js';

export async function listGames(req, res) {
  const result = await gamesService.listGames(req.validatedQuery);
  res.status(200).json(result);
}

export async function getStats(req, res) {
  const stats = await gamesService.getStats();
  res.status(200).json(stats);
}

export async function getGameById(req, res) {
  const game = await gamesService.getGameById(req.params.id);
  res.status(200).json(game);
}

export async function createGame(req, res) {
  const created = await gamesService.createGame(req.validatedBody);
  res.status(201).json(created);
}

export async function replaceGame(req, res) {
  const updated = await gamesService.replaceGame(req.params.id, req.validatedBody);
  res.status(200).json(updated);
}

export async function patchGame(req, res) {
  const updated = await gamesService.patchGame(req.params.id, req.validatedBody);
  res.status(200).json(updated);
}

export async function deleteGame(req, res) {
  await gamesService.deleteGame(req.params.id);
  res.status(204).end();
}
