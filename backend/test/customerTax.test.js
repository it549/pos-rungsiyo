// Corporate customers: found by name or tax ID, and printed with their address.
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, client } = require('./helpers');
const { parseReply } = require('../src/lib/rdVat');
const { taxIdLine } = require('../src/lib/docLabels');

const reply = (fields) => {
  const data = Object.fromEntries(Object.entries(fields).map(([k, v]) => [`v${k}`, [v]]));
  return `<soap:Body><ServiceResponse><ServiceResult xsi:type="xsd:string">${JSON.stringify(data)}</ServiceResult></ServiceResponse></soap:Body>`;
};

test('the Revenue Department reply becomes a name and an address', () => {
  const found = parseReply(reply({
    titleName: 'บริษัท', Name: 'ตัวอย่าง จำกัด', Surname: '-', BranchNumber: 0, HouseNumber: '1', FloorNumber: '2', VillageName: '-',
    StreetName: 'สีลม', Thambol: 'สีลม', Amphur: 'บางรัก', Province: 'กรุงเทพมหานคร', PostCode: '10500',
  }));
  assert.deepEqual([found.name, found.address, found.branchCode], ['บริษัท ตัวอย่าง จำกัด', '1 ชั้น 2 ถนนสีลม แขวงสีลม เขตบางรัก กรุงเทพมหานคร 10500', '00000']);
  assert.deepEqual(found.parts, { line1: '1 ชั้น 2 ถนนสีลม', subdistrict: 'แขวงสีลม', district: 'เขตบางรัก', province: 'กรุงเทพมหานคร', postcode: '10500' });
  assert.match(parseReply(reply({ Name: 'ก', Province: 'เชียงใหม่', Amphur: 'เมือง' })).address, /อำเภอเมือง จังหวัดเชียงใหม่/);
  assert.equal(parseReply(reply({})), null);
  assert.equal(taxIdLine({ customerGstin: '1234567890123', customerBranch: '00002' }), 'เลขประจำตัวผู้เสียภาษี 1234567890123 (สาขาที่ 00002)');
});

test('a tax bill keeps the customer for next time; no customer means a cash sale', async (t) => {
  const srv = await startServer();
  t.after(() => srv.stop());
  const boss = client(srv.base);
  assert.equal((await boss.post('/api/auth/register', { name: 'Boss', email: 'boss@example.test', password: 'customer-test-password' })).status, 201);
  assert.equal((await boss.post('/api/settings', { shopName: 'Shop', address1: 'Address', currencyCode: 'THB' })).status, 201);
  const product = (await boss.post('/api/products', { barcode: 'C1', name: 'Item', purchasePrice: 5, sellingPrice: 10, taxRate: 0, stock: 9 })).data;
  const sell = async (extra) => (await boss.post('/api/invoices', { items: [{ productId: product.id, quantity: 1 }], amountPaid: 10, ...extra })).data;

  assert.equal((await sell({})).customerName, 'ขายเงินสด');
  const company = { customerName: 'บริษัท ตัวอย่าง จำกัด', customerGstin: '1234567890123', customerAddress: '1 ถนนสีลม', customerBranch: '00000' };
  const first = await sell(company);
  assert.equal(first.customerAddress, '1 ถนนสีลม');

  const [saved] = (await boss.get(`/api/customers?q=${encodeURIComponent('ตัวอย่าง')}`)).data;
  assert.equal(saved.phone, null);
  assert.equal(saved.id, first.customerId);
  // Known tax IDs are answered from our own records, without the outside service.
  const known = (await boss.get('/api/customers/tax-lookup/1234567890123')).data;
  assert.deepEqual([known.source, known.customer.id, known.address], ['customer', saved.id, '1 ถนนสีลม']);
  assert.equal((await boss.get('/api/customers/tax-lookup/123')).status, 400);

  const again = await sell({ customerId: saved.id });
  assert.deepEqual([again.customerName, again.customerGstin, again.customerBranch], ['บริษัท ตัวอย่าง จำกัด', '1234567890123', '00000']);
  assert.equal((await sell(company)).customerId, saved.id);
  assert.equal((await boss.get(`/api/customers/${saved.id}`)).data.name, saved.name);
  const areas = (await boss.get('/api/postcodes/10500')).data;
  assert.ok(areas.some((a) => a.subdistrict === 'แขวงสีลม' && a.district === 'เขตบางรัก' && a.province === 'กรุงเทพมหานคร'));
  assert.deepEqual((await boss.get('/api/postcodes/constructor')).data, []);
  // Two companies without a phone must not collide on the unique column.
  assert.equal((await boss.post('/api/customers', { name: 'No phone', phone: '' })).status, 201);
});
