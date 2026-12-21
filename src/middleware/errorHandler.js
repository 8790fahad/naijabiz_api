const logger = require("../config/logger");

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  logger.error(err);
  const status = err.status || err.statusCode || 500;
  res.status(status).json({
    error: err.message || "Internal server error",
    details: err.details || undefined,
  });
}

module.exports = { errorHandler };
