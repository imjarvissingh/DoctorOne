import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseDiseaseOntology, parseMedlinePlus } from '../lib/conditions.mjs';
import { parseHospitals } from '../lib/hospitals.mjs';

const fixture = (name) => readFileSync(new URL(`fixtures/${name}`, import.meta.url), 'utf8');

test('hospital rows become unverified records without personal contacts', () => {
  const { records, skipped } = parseHospitals(fixture('hospitals.csv'));
  assert.equal(records.length, 2);
  assert.equal(skipped, 2);
  assert.equal(records[0].name, 'Sample Imported Hospital, Block A');
  assert.equal(records[0].phone, '0542-2000000');
  assert.equal(records[0].government, true);
  assert.equal(records[1].type, 'phc');
  assert.equal(records[1].phone, null);
  assert.doesNotMatch(JSON.stringify(records), /9800000000|@example/);
});

const csv = (...rows) =>
  ['sr_no,hospital_name,hospital_category,district,location_coordinates,telephone', ...rows].join(
    '\n',
  );
const row = (number, name, telephone, category = 'Private') =>
  `${number},${name},${category},Varanasi,"25.32, 82.98",${telephone}`;

test('a mobile number is dropped however it is written', () => {
  for (const mobile of ['09800000000', '+91 09800000000', '+91-9800000000', '098000 00000']) {
    const [record] = parseHospitals(csv(row(1, 'Sample Hospital', mobile))).records;
    assert.equal(record.phone, null, mobile);
  }
  for (const landline of ['080-23456789', '0755 2345678', '0542-2000000']) {
    const [record] = parseHospitals(csv(row(1, 'Sample Hospital', landline))).records;
    assert.equal(record.phone, landline);
  }
});

test('a row number reused for another hospital makes a new record', () => {
  const [before] = parseHospitals(csv(row(7, 'Sample Hospital One', ''))).records;
  const [after] = parseHospitals(csv(row(7, 'Sample Hospital Two', ''))).records;
  assert.notEqual(before.siteId, after.siteId);
  assert.notEqual(before.sourceKey, after.sourceKey);
});

test('a private or charitable trust is not marked as government', () => {
  const [trust] = parseHospitals(csv(row(1, 'Sample Trust Hospital', '', 'Public Trust'))).records;
  assert.equal(trust.government, false);
});

test('the same row always gets the same ID', () => {
  const [a] = parseHospitals(fixture('hospitals.csv')).records;
  const [b] = parseHospitals(fixture('hospitals.csv')).records;
  assert.equal(a.siteId, b.siteId);
});

test('an unknown layout is reported, not guessed', () => {
  assert.throws(() => parseHospitals('a,b\n1,2\n'), /Columns not found/);
});

test('MedlinePlus keeps only the English summary as plain text', () => {
  const topics = parseMedlinePlus(fixture('medlineplus.xml'));
  assert.equal(topics.length, 1);
  assert.equal(topics[0].body, 'First paragraph with a link.\n- One & two');
  assert.doesNotMatch(JSON.stringify(topics), /Someone else|bad\(\)|<a/);
});

test('Disease Ontology skips obsolete and undefined terms', () => {
  const terms = parseDiseaseOntology(fixture('doid.obo'));
  assert.deepEqual(
    terms.map((t) => t.title),
    ['sample disease'],
  );
  assert.equal(terms[0].body, 'A made-up disease with a "quoted" word.');
  assert.equal(terms[0].slug, 'doid-0000001-sample-disease');
});
