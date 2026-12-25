// The company's product export marks goods that are not being sold right now
// with a leading "xxx". The name is kept as written; only the status follows.
const isPausedName = (name) => /^\s*x{3,}/i.test(String(name ?? ''));

module.exports = { isPausedName };
