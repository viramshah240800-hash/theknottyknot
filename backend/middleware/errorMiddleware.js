export function notFoundHandler(_request, response) {
  response.status(404).json({ message: "API route not found." });
}

export function errorHandler(error, _request, response, _next) {
  console.error(error);

  if (error.code === 11000) {
    return response
      .status(409)
      .json({ message: "A record with that name or URL slug already exists." });
  }

  if (error.name === "ValidationError") {
    return response.status(400).json({ message: error.message });
  }

  if (error.name === "MulterError") {
    const statusCode = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    const message =
      error.code === "LIMIT_FILE_SIZE"
        ? "Each image must be 5 MB or smaller."
        : "The image upload could not be processed.";
    return response.status(statusCode).json({ message });
  }

  const statusCode = error.statusCode || error.status || 500;
  const message =
    statusCode >= 500 && !error.expose
      ? "An unexpected server error occurred."
      : error.message;

  response.status(statusCode).json({ message });
}
