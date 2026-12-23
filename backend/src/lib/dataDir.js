const path = require('path');

// Where mutable data (signing secret, signatures, product images) lives.
// Defaults to `backend/data`; NODEDR_DATA_DIR overrides it.
const DATA_DIR = process.env.NODEDR_DATA_DIR
  ? path.resolve(process.env.NODEDR_DATA_DIR)
  : path.join(__dirname, '..', '..', 'data');

module.exports = { DATA_DIR };
