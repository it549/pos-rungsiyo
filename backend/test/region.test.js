const test = require('node:test');
const assert = require('node:assert/strict');
const { supportsUpi, withCountryPrefix } = require('../src/lib/region');

test('UPI only for rupee shops; India prefix only on 10-digit numbers from rupee shops', () => {
  assert.equal(supportsUpi({ currencyCode: 'INR' }), true);
  assert.equal(supportsUpi({ currencyCode: 'EUR' }), false);
  assert.equal(withCountryPrefix({ currencyCode: 'INR' }, '9999900000'), '919999900000');
  assert.equal(withCountryPrefix({ currencyCode: 'INR' }, '919999900000'), '919999900000');
  assert.equal(withCountryPrefix({ currencyCode: 'EUR' }, '9999900000'), '9999900000');
});
