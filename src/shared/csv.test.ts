import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CUSTOMER_HEADERS,
  addDaysIsoDate,
  buildWhatsAppUrl,
  classifyFollowUp,
  deriveStatusFromFeedback,
  extractMaxNumericId,
  filterCustomers,
  findDuplicateCustomerByPhone,
  formatNextId,
  parseCsvRecords,
  parseCsvRows,
  renderTemplateMessage,
  serializeCsv,
  validateCustomerInput,
} from './csv.ts';
import type { Customer } from './types.ts';

const sampleCustomers: Customer[] = [
  {
    CustomerID: 'CUS0001',
    Name: 'Ravi Kumar',
    Mobile: '9876543210',
    WhatsAppNo: '9876543210',
    Address: '123 MG Road, Chennai',
    Type: 'Individual',
    Source: 'Walk-in',
    EnquiryDate: '2026-12-10',
    Status: 'Pending',
    AssignedTo: 'Ananya',
    NextFollowUp: '2026-12-16',
    Remarks: 'Interested in home loan',
  },
  {
    CustomerID: 'CUS0002',
    Name: 'Meera Textiles',
    Mobile: '9845011223',
    WhatsAppNo: '9845011223',
    Address: '45 Bazaar Street, Coimbatore',
    Type: 'Business',
    Source: 'Referral',
    EnquiryDate: '2026-12-12',
    Status: 'Converted',
    AssignedTo: 'Vikram',
    NextFollowUp: '2026-12-15',
    Remarks: 'Signed annual contract',
  },
];

test('RFC 4180 CSV roundtrip preserves commas, quotes, and newlines', () => {
  const tricky: Customer[] = [
    {
      ...sampleCustomers[0],
      Address: 'Plot 12, "Green" Avenue, Chennai',
      Remarks: 'Line 1\nLine 2, urgent',
    },
  ];
  const csv = serializeCsv(CUSTOMER_HEADERS, tricky);
  const parsed = parseCsvRecords<Record<string, string>>(csv, CUSTOMER_HEADERS);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.records.length, 1);
  assert.equal(parsed.records[0].Address, 'Plot 12, "Green" Avenue, Chennai');
  assert.equal(parsed.records[0].Remarks, 'Line 1\nLine 2, urgent');
});

test('parseCsvRows handles UTF-8 BOM and CRLF', () => {
  const rows = parseCsvRows('\uFEFFA,B\r\n1,"hello, world"\r\n');
  assert.deepEqual(rows, [
    ['A', 'B'],
    ['1', 'hello, world'],
  ]);
});

test('ID extraction and formatting increments correctly', () => {
  const max = extractMaxNumericId(['CUS0001', 'CUS0009', 'CUS0003'], 'CUS');
  assert.equal(max, 9);
  assert.equal(formatNextId('CUS', max), 'CUS0010');
});

test('Duplicate phone detection matches formatted and raw numbers across Mobile and WhatsAppNo', () => {
  const match = findDuplicateCustomerByPhone(sampleCustomers, '+91 98765-43210');
  assert.equal(match?.CustomerID, 'CUS0001');

  const excluded = findDuplicateCustomerByPhone(sampleCustomers, '9876543210', '', 'CUS0001');
  assert.equal(excluded, null);
});

test('Follow-up urgency classification distinguishes overdue, today, upcoming, and closed leads', () => {
  assert.equal(classifyFollowUp('2026-12-15', 'Pending', '2026-12-16'), 'overdue');
  assert.equal(classifyFollowUp('2026-12-16', 'Pending', '2026-12-16'), 'today');
  assert.equal(classifyFollowUp('2026-12-18', 'Pending', '2026-12-16'), 'upcoming');
  assert.equal(classifyFollowUp('2026-12-15', 'Converted', '2026-12-16'), 'none');
  assert.equal(addDaysIsoDate('2026-12-16', 1), '2026-12-17');
});

test('Feedback status derivation updates lead status appropriately', () => {
  assert.equal(deriveStatusFromFeedback('New', 'Interested'), 'Interested');
  assert.equal(deriveStatusFromFeedback('New', 'No answer'), 'Pending');
  assert.equal(deriveStatusFromFeedback('Interested', 'Converted'), 'Converted');
  assert.equal(deriveStatusFromFeedback('Pending', 'Not interested'), 'Rejected');
});

test('WhatsApp template rendering and URL building encodes placeholders cleanly', () => {
  const msg = renderTemplateMessage(
    'Hello {Name} ({CustomerID}), following up on {Source}.',
    sampleCustomers[0]
  );
  assert.equal(msg, 'Hello Ravi Kumar (CUS0001), following up on Walk-in.');
  const url = buildWhatsAppUrl('9876543210', msg, '91');
  assert.equal(
    url,
    'https://wa.me/919876543210?text=Hello%20Ravi%20Kumar%20(CUS0001)%2C%20following%20up%20on%20Walk-in.'
  );
});

test('Customer validation rejects missing name or bad phone', () => {
  const errs = validateCustomerInput({ Name: 'A', Mobile: '123', Source: '' });
  assert.equal(errs.length, 3);
});

test('Customer filter supports DueFollowUp and global query', () => {
  const due = filterCustomers(sampleCustomers, '', 'DueFollowUp', '2026-12-16');
  assert.equal(due.length, 1);
  assert.equal(due[0].CustomerID, 'CUS0001');

  const byId = filterCustomers(sampleCustomers, 'meera', 'All', '2026-12-16');
  assert.equal(byId.length, 1);
  assert.equal(byId[0].CustomerID, 'CUS0002');
});
