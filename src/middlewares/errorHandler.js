import { ApiError } from '../utils/apiError.js';
import { logger } from '../utils/logger.js';
import { isProd } from '../config/env.js';

const PG_ERRORS = {
  '23505': [409, 'DUPLICATE'],          // unique_violation
  '23503': [409, 'REFERENCE_ERROR'],    // foreign_key_violation
  '23514': [400, 'CONSTRAINT_FAILED'],  // check_violation
  '23502': [400, 'MISSING_FIELD'],      // not_null_violation
  '22P02': [400, 'INVALID_INPUT'],      // invalid uuid / enum text
};

// Express recognises an error handler by its 4 arguments, so keep `next`.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
  }
  if (err.code && PG_ERRORS[err.code]) {
    const [status, code] = PG_ERRORS[err.code];
    return res.status(status).json({
      error: { code, message: isProd ? 'Request violates a data rule' : err.detail || err.message, constraint: err.constraint },
    });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Malformed JSON body' } });
  }
  logger.error({ err, path: req.originalUrl }, 'Unhandled error');
  return res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong' } });
}