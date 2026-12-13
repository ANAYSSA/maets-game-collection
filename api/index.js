import { handleRequest } from '../modules/router.js';
import { logRequest } from '../modules/logger.js';
import { sendError } from '../modules/http-helpers.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  logRequest(req, res);

  try {
    await handleRequest(req, res);
  } catch (err) {
    console.error(err);
    if (res.headersSent) {
      res.end();
    } else {
      sendError(res, 500, 'Internal Server Error');
    }
  }
}
