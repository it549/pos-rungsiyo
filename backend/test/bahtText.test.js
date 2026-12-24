const test = require('node:test');
const assert = require('node:assert/strict');
const { bahtText } = require('../src/lib/bahtText');

test('bahtText: reads Thai amounts, including the irregular ten, twenty and trailing one', () => {
  const cases = [
    [0, 'ศูนย์บาทถ้วน'],
    [1, 'หนึ่งบาทถ้วน'],
    [11, 'สิบเอ็ดบาทถ้วน'],
    [21.5, 'ยี่สิบเอ็ดบาทห้าสิบสตางค์'],
    [101, 'หนึ่งร้อยเอ็ดบาทถ้วน'],
    [0.25, 'ยี่สิบห้าสตางค์'],
    [1234567.89, 'หนึ่งล้านสองแสนสามหมื่นสี่พันห้าร้อยหกสิบเจ็ดบาทแปดสิบเก้าสตางค์'],
    [1000001, 'หนึ่งล้านเอ็ดบาทถ้วน'],
  ];
  for (const [n, words] of cases) assert.equal(bahtText(n), words, String(n));
});
