// Company name and address for a 13-digit tax ID, from the Revenue
// Department's VAT registrant service. It only knows VAT-registered businesses
// and accepts the fixed public account below.
const URL_ = 'https://rdws.rd.go.th/jsonRD/vatserviceRD3.asmx';
const NS = 'https://rdws.rd.go.th/JserviceRD3/vatserviceRD3';

const envelope = (taxId, branch) =>
  `<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body><Service xmlns="${NS}">` +
  `<username>anonymous</username><password>anonymous</password><TIN>${taxId}</TIN><Name></Name>` +
  `<ProvinceCode>0</ProvinceCode><BranchNumber>${branch}</BranchNumber><AmphurCode>0</AmphurCode></Service></soap:Body></soap:Envelope>`;

// The result is JSON inside the SOAP body: one array per field, "-" for empty.
function parseReply(xml) {
  const match = /<ServiceResult[^>]*>([\s\S]*?)<\/ServiceResult>/.exec(xml);
  if (!match) throw new Error('Unexpected reply');
  const data = JSON.parse(match[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
  const get = (key) => {
    const value = String(data[`v${key}`]?.[0] ?? '').trim();
    return value === '-' ? '' : value;
  };

  const name = [get('Name'), get('Surname')].filter(Boolean).join(' ');
  if (!name) return null;

  const title = get('titleName');
  const province = get('Province');
  const bangkok = province.startsWith('กรุงเทพ');
  const part = (label, key) => (get(key) ? `${label}${get(key)}` : '');
  const line1 = [
    get('HouseNumber'),
    part('อาคาร', 'BuildingName'),
    part('ชั้น ', 'FloorNumber'),
    part('ห้อง ', 'RoomNumber'),
    part('หมู่บ้าน', 'VillageName'),
    part('หมู่ ', 'MooNumber'),
    part('ซอย', 'SoiName'),
    part('ถนน', 'StreetName'),
  ]
    .filter(Boolean)
    .join(' ');
  const parts = {
    line1,
    subdistrict: part(bangkok ? 'แขวง' : 'ตำบล', 'Thambol'),
    district: part(bangkok ? 'เขต' : 'อำเภอ', 'Amphur'),
    province: bangkok ? province : part('จังหวัด', 'Province'),
    postcode: get('PostCode'),
  };
  const address = Object.values(parts).filter(Boolean).join(' ');

  return {
    // "บริษัท" reads with a space, "นาย"/"นางสาว" without.
    name: !title || name.startsWith(title) ? name : `${title}${/^(บริษัท|ธนาคาร|ห้างหุ้นส่วน)/.test(title) ? ' ' : ''}${name}`,
    address,
    parts,
    branchCode: String(Number(get('BranchNumber')) || 0).padStart(5, '0'),
  };
}

async function lookupVatRegistrant(taxId, branchCode = '00000') {
  const res = await fetch(URL_, {
    method: 'POST',
    headers: { 'content-type': 'text/xml; charset=utf-8', SOAPAction: `"${NS}/Service"` },
    body: envelope(taxId, Number(branchCode)),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Revenue Department replied ${res.status}`);
  return parseReply(await res.text());
}

module.exports = { lookupVatRegistrant, parseReply };
