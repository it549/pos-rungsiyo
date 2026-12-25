// The company logo printed on documents. Receipts use a black-and-white copy
// because thermal paper has no grey or colour.
const fs = require('fs');
const path = require('path');

const read = (name) => fs.readFileSync(path.join(__dirname, '../../assets', name));

const receiptLogo = read('logo-receipt.png');
const colorLogo = read('logo.png');

module.exports = {
  receiptLogo,
  colorLogo,
  receiptLogoDataUri: `data:image/png;base64,${receiptLogo.toString('base64')}`,
};
