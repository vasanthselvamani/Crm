import test from 'node:test';
import assert from 'node:assert/strict';
import { createZipArchive, extractZipArchive } from './zip.ts';

test('ZIP archive roundtrip preserves UTF-8 CSV and JSON files accurately', () => {
  const buf = createZipArchive([
    { name: 'data/customers.csv', content: 'CustomerID,Name\r\nCUS0001,Ravi Kumar\r\n' },
    { name: 'config/config.json', content: JSON.stringify({ version: '1.0' }) },
  ]);

  const extracted = extractZipArchive(buf);
  assert.equal(extracted.length, 2);
  assert.equal(extracted[0].name, 'data/customers.csv');
  assert.equal(extracted[0].content.toString('utf8'), 'CustomerID,Name\r\nCUS0001,Ravi Kumar\r\n');
  assert.equal(extracted[1].name, 'config/config.json');
  assert.equal(extracted[1].content.toString('utf8'), '{"version":"1.0"}');
});

test('ZIP extractor rejects malformed buffers', () => {
  assert.throws(() => extractZipArchive(Buffer.from('not a zip')), /Invalid ZIP/);
});
