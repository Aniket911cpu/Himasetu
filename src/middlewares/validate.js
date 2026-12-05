import { ApiError } from '../utils/apiError.js';

/** validate({ body, query, params }) – each one is an optional Zod schema */
export const validate = (schemas) => (req, res, next) => {
  req.valid = {};
  for (const key of ['params', 'query', 'body']) {
    if (!schemas[key]) continue;
    const result = schemas[key].safeParse(req[key] ?? {});
    if (!result.success) {
      const details = result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
      return next(ApiError.badRequest('VALIDATION_ERROR', 'Invalid request', details));
    }
    req.valid[key] = result.data;
  }
  next();
};