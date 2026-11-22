import test from 'node:test';
import assert from 'node:assert';
import { searchTests, browseTests, highlightSegments, badgeFor, LAB_TEST_RECORDS } from './lab-search.ts';

test.describe('lab-search');

test('searchTests finds urinary tests', () => {
  const r = searchTests('urinary');
  assert.ok(r.length > 5);
  assert.ok(r.slice(0, 15).every((t) => String(t.name).toLowerCase().includes('urinary')));
});

test('searchTests is case-insensitive and capped at 200', () => {
  const r = searchTests('c');
  assert.ok(r.length === 200);
});

test('empty query returns the browse list capped at the limit', () => {
  assert.equal(searchTests('   ').length, 200);
  assert.equal(searchTests('   ')[0].name, browseTests()[0].name);
});

test('browseTests lists the full menu, name-sorted', () => {
  const r = browseTests();
  assert.equal(r.length, LAB_TEST_RECORDS.length);
  assert.ok(r.every((t, i) => i === 0 || r[i - 1].name.localeCompare(t.name) <= 0));
});

test('zinc query: prefix hits rank first, exact name in top two', () => {
  const r = searchTests('zinc');
  assert.ok(r[0].name.includes('ZINC'));
  assert.ok(r.slice(0, 2).some((t) => t.name === 'ZINC'));
});

test('code search works', () => {
  const r = searchTests('t8834');
  assert.ok(r.some((t) => t.code === 'T8834'));
});

test('badgeFor maps proc types', () => {
  const r = searchTests('zinc');
  const exact = r.find((t) => t.name === 'ZINC');
  assert.ok(exact !== undefined);
  assert.equal(badgeFor(exact!), 'In-house');
  assert.equal(badgeFor(r[0]), 'Outsourced');
});

test('every outsourced test carries a vendor', () => {
  assert.ok(LAB_TEST_RECORDS.filter((t) => t.proc_type === 'OutSource')
    .every((t) => !!t.b2b));
});

test('highlightSegments splits at match (case-insensitive)', () => {
  const segs = highlightSegments('ZINC', 'zin');
  assert.equal(segs[0].part, 'ZIN');
  assert.equal(segs[0].hit, true);
});

test('no match returns single plain segment', () => {
  const segs = highlightSegments('IRON', 'zin');
  assert.equal(segs.length, 1);
  assert.equal(segs[0].hit, false);
});
