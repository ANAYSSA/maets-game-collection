import { Router } from 'express';
import * as gamesController from '../controllers/games.controller.js';
import {
  validateGamesQuery,
  validateGameCreate,
  validateGameReplace,
  validateGamePatch,
} from '../middleware/validateGame.js';
import { AppError } from '../middleware/errorHandler.js';

const router = Router();

function methodNotAllowed(allow) {
  return (req, res, next) => {
    const routePath = req.originalUrl.split('?')[0];
    next(
      new AppError(405, 'Method Not Allowed', `Method ${req.method} is not allowed on ${routePath}`, {
        allow,
      })
    );
  };
}

router
  .route('/')
  .get(validateGamesQuery, gamesController.listGames)
  .post(validateGameCreate, gamesController.createGame)
  .all(methodNotAllowed('GET, POST'));

router
  .route('/stats')
  .get(gamesController.getStats)
  .all(methodNotAllowed('GET'));

router
  .route('/:id')
  .get(gamesController.getGameById)
  .put(validateGameReplace, gamesController.replaceGame)
  .patch(validateGamePatch, gamesController.patchGame)
  .delete(gamesController.deleteGame)
  .all(methodNotAllowed('GET, PUT, PATCH, DELETE'));

export default router;
