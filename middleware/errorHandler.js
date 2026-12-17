export class AppError extends Error {
  constructor(status, error, message, extras = {}) {
    super(message);
    this.status = status;
    this.error = error;
    this.details = extras.details;
    this.allow = extras.allow;
  }
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const requestId = req.requestId || 'unknown';

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Bad Request',
      message: 'Request body must be valid JSON',
      requestId,
    });
  }

  if (err.type === 'entity.too.large') {
    return res.status(400).json({
      error: 'Bad Request',
      message: 'Request body is too large',
      requestId,
    });
  }

  if (err instanceof AppError) {
    if (err.allow) {
      res.set('Allow', err.allow);
    }

    const body = {
      error: err.error,
      message: err.message,
      requestId,
    };

    if (err.details) {
      body.details = err.details;
    }

    return res.status(err.status).json(body);
  }

  console.error(`[${requestId}]`, err);
  return res.status(500).json({
    error: 'Internal Server Error',
    message: 'An unexpected error occurred',
    requestId,
  });
}
