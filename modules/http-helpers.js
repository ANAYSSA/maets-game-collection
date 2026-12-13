const MAX_BODY_SIZE = 100_000;

export class BodyError extends Error {}

export function sendJson(res, status, data, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  res.end(JSON.stringify(data));
}

export function sendError(res, status, message, headers = {}) {
  sendJson(res, status, { error: message }, headers);
}

export async function readBody(req) {
  let body = '';

  for await (const chunk of req) {
    body += chunk;
    if (body.length > MAX_BODY_SIZE) {
      throw new BodyError('Request body is too large');
    }
  }

  try {
    return JSON.parse(body);
  } catch {
    throw new BodyError('Request body must be valid JSON');
  }
}
