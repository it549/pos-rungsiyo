// Where the shop trades decides which local rules apply. Every region-specific
// branch asks one of these, so adding a market means editing this file rather
// than hunting for `currencyCode === ...` checks.

const INDIA_CURRENCY = 'INR';

// UPI payment links and QR codes exist only for rupee shops.
const supportsUpi = (shop) => shop?.currencyCode === INDIA_CURRENCY;

// Customer phone numbers are stored without a country code; add India's
// when a 10-digit number is used to open a WhatsApp link from a rupee shop.
const withCountryPrefix = (shop, phone) => (phone.length === 10 && shop?.currencyCode === INDIA_CURRENCY ? `91${phone}` : phone);

module.exports = { supportsUpi, withCountryPrefix };
