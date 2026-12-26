// Turns rows of the National Hospital Directory (data.gov.in, GODL-India) into unverified records.
// The real file's column names have not been checked here (the site is not reachable from the build
// machine), so several spellings are accepted and missing columns are reported.
import { createHash } from 'node:crypto';
import { parse } from 'csv-parse/sync';

export const SOURCE_NAME = 'National Hospital Directory (data.gov.in)';
export const RIGHTS = 'Government Open Data License - India (GODL-India)';

const COLUMNS = {
  id: ['sr_no', 's_no', 'id'],
  name: ['hospital_name', 'name'],
  coordinates: ['location_coordinates', 'coordinates'],
  district: ['district'],
  state: ['state'],
  address: ['address_original_first_line', 'address', 'location'],
  category: ['hospital_category', 'category'],
  careType: ['hospital_care_type', 'care_type'],
  pincode: ['pincode', 'pin_code'],
  telephone: ['telephone'],
};
const REQUIRED = ['name', 'coordinates', 'district'];

const key = (header) =>
  header
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
const clean = (value) => {
  const text = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  return /^(0|na|n\/a|null|-)?$/i.test(text) ? '' : text;
};

export function stableId(seed) {
  const h = createHash('sha256').update(seed).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export function slug(text) {
  const value = text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return /^[a-z]/.test(value) && value.length > 1 ? value : null;
}

function facilityType(text) {
  if (/primary health/i.test(text)) return 'phc';
  if (/community health/i.test(text)) return 'chc';
  if (/clinic|dispensary/i.test(text)) return 'clinic';
  return 'hospital';
}

/** Personal mobiles and e-mail addresses are never imported: only a landline-style number. */
function landline(text) {
  const first = text.split(/[,;/]/)[0]?.trim() ?? '';
  const digits = first.replace(/\D/g, '');
  if (digits.length < 6 || digits.length > 13) return null;
  // Ten digits starting 6 to 9, with or without 91 or 0 in front, may be someone's mobile. A short
  // area code set apart, as in "080-23456789", is a city landline.
  if (/^(?:91)?0?[6-9]\d{9}$/.test(digits) && !/^0\d{2,3}[ -]\d{6,8}$/.test(first)) return null;
  return /^\+?[0-9 -]{6,20}$/.test(first) ? first : null;
}

export function parseHospitals(csv) {
  const rows = parse(csv, {
    bom: true,
    columns: (headers) => headers.map(key),
    skip_empty_lines: true,
    relax_column_count: true,
  });
  const headers = Object.keys(rows[0] ?? {});
  const column = Object.fromEntries(
    Object.entries(COLUMNS).map(([field, names]) => [
      field,
      names.find((n) => headers.includes(n)),
    ]),
  );
  const missing = REQUIRED.filter((field) => !column[field]);
  if (missing.length) {
    throw new Error(
      `Columns not found for: ${missing.join(', ')}. The file has: ${headers.join(', ')}`,
    );
  }

  const records = [];
  let skipped = 0;
  for (const row of rows) {
    const get = (field) => (column[field] ? clean(row[column[field]]) : '');
    const name = get('name').slice(0, 160);
    const district = get('district');
    const [lat, lng] = get('coordinates').split(',').map(Number);
    const cityCode = slug(district);
    if (name.length < 2 || !cityCode || !(lat > 6 && lat < 38 && lng > 68 && lng < 98)) {
      skipped += 1;
      continue;
    }
    // Row numbers can move between releases of the file, so the name is part of the key: a moved
    // row becomes a new record instead of overwriting another hospital's.
    const sourceKey = `nhd:${[get('id') || `${lat},${lng}`, name, district, get('pincode')]
      .join('|')
      .toLowerCase()}`;
    const address = [get('address'), district, get('state'), get('pincode')]
      .filter(Boolean)
      .join(', ')
      .slice(0, 300);
    records.push({
      sourceKey,
      providerId: stableId(`provider:${sourceKey}`),
      siteId: stableId(`site:${sourceKey}`),
      type: facilityType(`${get('category')} ${get('careType')} ${name}`),
      name,
      address,
      cityCode,
      city: district,
      lat,
      lng,
      government:
        /public|government|govt/i.test(get('category')) &&
        !/private|trust|charit/i.test(get('category')),
      phone: landline(get('telephone')),
    });
  }
  return { records, skipped };
}
