import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countNonEmptyLines, MAX_ENTRIES, validateBulk, validateIdentifier
} from './validator.js';

test('validates a CIN and decodes each known segment', () => {
  const result = validateIdentifier(' L17110MH1973PLC019786 ');
  assert.equal(result.valid, true);
  assert.equal(result.listing, 'Listed');
  assert.equal(result.state, 'Maharashtra');
  assert.equal(result.year, '1973');
  assert.equal(result.companyType, 'Public Limited Company');
  assert.equal(result.registration, '019786');
});

test('reports independent CIN segment errors and does not guess category codes', () => {
  const invalid = validateIdentifier('X17A10XX20A3ZZZ01B786');
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.some((error) => error.includes('Character 1')));
  assert.ok(invalid.errors.some((error) => error.includes('Characters 2–6')));
  assert.ok(invalid.errors.some((error) => error.includes('Unrecognized state')));
  assert.ok(invalid.errors.some((error) => error.includes('incorporation year')));
  assert.ok(invalid.errors.some((error) => error.includes('registration number')));

  const unknownCategory = validateIdentifier('L17110MH1973XYZ019786');
  assert.equal(unknownCategory.valid, true);
  assert.equal(unknownCategory.companyType, 'Unmapped code (XYZ)');
});

test('accepts the assignment LLPIN pattern case-insensitively and reports malformed parts', () => {
  const valid = validateIdentifier(' aaa-1234 ');
  assert.equal(valid.valid, true);
  assert.equal(valid.entityType, 'LLP');
  assert.equal(valid.normalized, 'AAA-1234');
  assert.equal(valid.registration, '1234');

  const invalid = validateIdentifier('AA-12X');
  assert.equal(invalid.valid, false);
  assert.equal(invalid.entityType, 'LLP');
  assert.equal(invalid.errors.length, 2);
});

test('counts non-empty lines and deduplicates entries without case sensitivity', () => {
  const bulk = validateBulk(' L17110MH1973PLC019786 \r\n\nl17110mh1973plc019786\r\nAAA-1234');
  assert.equal(countNonEmptyLines(' \r\nAAA-1234\n'), 1);
  assert.equal(bulk.total, 3);
  assert.equal(bulk.duplicates, 1);
  assert.equal(bulk.results.length, 2);
  assert.equal(validateBulk(' \n\r\n').results.length, 0);
});

test('accepts exactly 500 non-empty entries and rejects 501', () => {
  const atLimit = Array(MAX_ENTRIES).fill('AAA-1234').join('\n');
  const overLimit = `${atLimit}\nAAA-1234`;
  assert.equal(validateBulk(atLimit).total, MAX_ENTRIES);
  assert.throws(() => validateBulk(overLimit), {
    name: 'RangeError',
    message: 'A maximum of 500 non-empty entries can be checked at once.'
  });
});
