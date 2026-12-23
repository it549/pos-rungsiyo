// An Error that carries the HTTP status routes answer with.
const httpError = (message, status = 400) => Object.assign(new Error(message), { status });

module.exports = { httpError };
