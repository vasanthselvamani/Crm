import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { LocalCrmStorage } from './storage.ts';

function makeTempDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'crm-storage-test-'));
}

test('LocalCrmStorage initializes seeded CSV/JSON files and performs atomic CRUD + backup/restore', async () => {
  const tmpDir = makeTempDir();
  try {
    const storage = new LocalCrmStorage(tmpDir);
    const boot = storage.getBootstrap();
    assert.equal(boot.customers.length, 6);
    assert.ok(fs.existsSync(path.join(tmpDir, 'data', 'customers.csv')));
    assert.ok(fs.existsSync(path.join(tmpDir, 'config', 'config.json')));

    // Create customer
    const created = await storage.createCustomer({
      Name: 'Priya Nair',
      Mobile: '9840123456',
      Type: 'Individual',
      Source: 'Walk-in',
    });
    assert.equal(created.ok, true);
    if (created.ok) {
      assert.equal(created.customer.CustomerID, 'CUS0007');
    }

    // Duplicate phone blocked unless forced
    const dupAttempt = await storage.createCustomer({
      Name: 'Duplicate Priya',
      Mobile: '9840123456',
      Type: 'Individual',
      Source: 'Referral',
    });
    assert.equal(dupAttempt.ok, false);
    if (!dupAttempt.ok) {
      assert.equal(dupAttempt.status, 409);
      assert.equal(dupAttempt.duplicate?.CustomerID, 'CUS0007');
    }

    // Feedback updates status & appends activity
    const fb = await storage.addCustomerFeedback('CUS0007', {
      type: 'Call',
      result: 'Interested',
      notes: 'Requested rate sheet',
      nextFollowUp: '2026-12-20',
    });
    assert.equal(fb.ok, true);
    if (fb.ok) {
      assert.equal(fb.customer.Status, 'Interested');
      assert.equal(fb.activity.ActivityID, 'ACT0008');
    }

    // ZIP Backup & Restore
    const backup = storage.createBackupZip();
    assert.ok(backup.buffer.length > 100);

    // Delete CUS0007 then restore from backup
    await storage.deleteOrArchiveCustomer('CUS0007', 'delete');
    assert.equal(storage.readCustomers().some((c) => c.CustomerID === 'CUS0007'), false);

    const restored = await storage.restoreFromBackupZip(backup.buffer);
    assert.ok(restored.restoredFiles.includes('data/customers.csv'));
    assert.equal(storage.readCustomers().some((c) => c.CustomerID === 'CUS0007'), true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
