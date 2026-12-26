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
});
