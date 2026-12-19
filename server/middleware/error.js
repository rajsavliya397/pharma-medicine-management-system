const errorHandler = (err, req, res, next) => {
  console.error(err.stack || err.message);

  const statusCode =
    err.statusCode ||
    (err.name === "ValidationError" || err.name === "CastError" ? 400 : 500);

  res.status(statusCode).json({
    success: false,
    message: err.message || "Internal Server Error",
    ...(typeof err.code === "string" && /^[A-Z0-9_]+$/.test(err.code)
      ? { code: err.code }
      : {})
  });
};

export default errorHandler;