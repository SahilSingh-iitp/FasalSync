export function notFound(req, res) {
  res.status(404).json({ error: 'Route not found' });
}

const databaseErrors = {
  '22P02': [400, 'A request value has an invalid format'],
  '22003': [400, 'A numeric value is outside the supported range'],
  '22007': [400, 'A date or time value has an invalid format'],
  '23502': [400, 'A required value is missing'],
  '23503': [400, 'A referenced record does not exist'],
  '23505': [409, 'A record with those details already exists'],
  '23514': [400, 'A request value does not meet a data rule'],
  '40001': [409, 'The request conflicted with another update; retry it'],
  '40P01': [409, 'The request conflicted with another update; retry it'],
};

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err?.name === 'ZodError' && Array.isArray(err.issues)) {
    return res.status(400).json({
      error: 'Request validation failed',
      details: err.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON request body' });
  }

  const databaseError = databaseErrors[err?.code];
  const status = databaseError?.[0]
    || (Number.isInteger(err?.status) && err.status >= 400 && err.status < 500 ? err.status : 500);

  if (err?.expose === true && Number.isInteger(err?.status) && err.status >= 400 && err.status < 600) {
    return res.status(err.status).json({ error: err.message || 'Request could not be completed' });
  }

  if (status >= 500) {
    console.error('[api] unhandled error', {
      name: err?.name || 'Error',
      code: err?.code,
      path: req.originalUrl,
    });
    return res.status(500).json({ error: 'Internal server error' });
  }

  return res.status(status).json({
    error: databaseError?.[1] || err.message || 'Request could not be completed',
  });
}
