const asyncHandler = (fn) => (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);

const notFoundHandler = (req, res) => {
    res.status(404).json({
        success: false,
        message: `Route not found: ${req.method} ${req.originalUrl}`
    });
};

const errorHandler = (err, req, res, next) => {
    const statusCode =
        err.statusCode ||
        (err.name === "ValidationError" || err.name === "CastError" ? 400 : 500);

    res.status(statusCode).json({
        success: false,
        message: err.message || "Internal server error",
        ...(process.env.NODE_ENV !== "production" && { stack: err.stack })
    });
};

module.exports = {
    asyncHandler,
    notFoundHandler,
    errorHandler
};