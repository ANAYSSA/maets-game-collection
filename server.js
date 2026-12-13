import http from 'node:http';
import { handleRequest } from './modules/router.js';
import { logRequest } from './modules/logger.js';
import { sendError } from './modules/http-helpers.js';

const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';

const server = http.createServer(async (req, res) => {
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
});

server.listen(PORT, HOST, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
