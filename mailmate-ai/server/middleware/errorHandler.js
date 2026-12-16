const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found"
  });
};

const errorHandler = (err, req, res, next) => {
  const status = err.status || err.statusCode || 500;

  if (status >= 500) {
    console.error("[MailMate AI] Unhandled error:", err);
  }

  const exposeMessage = err.expose === true || status < 500;

  res.status(status).json({
    success: false,
    message: exposeMessage ? err.message || "Something went wrong" : "Internal server error"
  });
};

module.exports = { notFoundHandler, errorHandler };
