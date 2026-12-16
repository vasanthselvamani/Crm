import type {
  Activity,
  Appointment,
  Customer,
  DuplicateMatch,
} from './types.ts';

export const CUSTOMER_HEADERS = [
  'CustomerID',
  'Name',
  'Mobile',
  'WhatsAppNo',
  'Address',
  'Type',
  'Source',
  'EnquiryDate',
  'Status',
  'AssignedTo',
  'NextFollowUp',
  'Remarks',
] as const;

export const ACTIVITY_HEADERS = [
  'ActivityID',
  'CustomerID',
  'Type',
  'DateTime',
  'Result',
  'Notes',
] as const;

export const APPOINTMENT_HEADERS = [
  'AppointmentID',
  'CustomerID',
  'DateTime',
  'Location',
  'Purpose',
  'Status',
] as const;

/**
 * Parses an RFC 4180 compliant CSV string into rows of string values.
 * Handles quoted fields, escaped double-quotes (""), commas inside quotes,
 * CRLF/LF line endings, and UTF-8 BOM.
 */
export function parseCsvRows(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, '');
  if (!text.trim()) {
    return [];
  }

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < text.length && text[i + 1] === '"') {
          currentField += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\r') {
      if (i + 1 < text.length && text[i + 1] === '\n') {
        i += 1;
      }
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else if (ch === '\n') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  // Drop trailing blank lines
  return rows.filter((row) => !(row.length === 1 && row[0].trim() === ''));
}

export function escapeCsvCell(value: unknown): string {
  const str = value == null ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeCsv<T extends object>(
  headers: readonly string[],
  records: T[]
): string {
  const lines: string[] = [headers.map((h) => escapeCsvCell(h)).join(',')];
  for (const record of records) {
    const map = record as Record<string, unknown>;
    const row = headers.map((h) => escapeCsvCell(map[h] ?? ''));
    lines.push(row.join(','));
  }
  return `${lines.join('\r\n')}\r\n`;
}

export function parseCsvRecords<T extends Record<string, string>>(
  csvText: string,
  expectedHeaders: readonly string[]
): { records: T[]; errors: string[] } {
  const rows = parseCsvRows(csvText);
  if (rows.length === 0) {
    return { records: [], errors: [] };
  }

  // Allow optional #version comment row before headers
  let headerIdx = 0;
  if (rows[0].length >= 1 && rows[0][0].startsWith('#version:')) {
    headerIdx = 1;
  }

  if (headerIdx >= rows.length) {
    return { records: [], errors: [] };
  }

  const rawHeaders = rows[headerIdx].map((h) => h.trim());
  const headerIndexMap = new Map<string, number>();
  rawHeaders.forEach((h, idx) => {
    headerIndexMap.set(h, idx);
  });

  const errors: string[] = [];
  const records: T[] = [];

  for (let r = headerIdx + 1; r < rows.length; r += 1) {
    const row = rows[r];
    if (row.every((cell) => cell.trim() === '')) {
      continue;
    }
    if (row.length < Math.min(3, rawHeaders.length)) {
      errors.push(`Row ${r + 1}: incomplete column count (${row.length})`);
      continue;
    }

    const obj: Record<string, string> = {};
    for (const key of expectedHeaders) {
      const idx = headerIndexMap.get(key);
      obj[key] = idx !== undefined && idx < row.length ? row[idx].trim() : '';
    }
    records.push(obj as T);
  }

  return { records, errors };
}

export function normalizePhone(phone: string): string {
  return phone.replace(/[^\d]/g, '');
}

export function isValidPhone(phone: string): boolean {
  const digits = normalizePhone(phone);
  return digits.length >= 7 && digits.length <= 15;
}

export function formatNextId(prefix: string, currentMax: number, width = 4): string {
  const nextNum = currentMax + 1;
  return `${prefix}${String(nextNum).padStart(width, '0')}`;
}

export function extractMaxNumericId(ids: string[], prefix: string): number {
  let max = 0;
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`^${escaped}(\\d+)$`, 'i');
  for (const id of ids) {
    const match = re.exec(id.trim());
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (!Number.isNaN(n) && n > max) {
        max = n;
      }
    }
  }
  return max;
}

export function phonesMatch(a: string, b: string): boolean {
  const da = normalizePhone(a);
  const db = normalizePhone(b);
  if (da.length < 7 || db.length < 7) return false;
  if (da === db) return true;
  if (da.length >= 10 && db.length >= 10) {
    return da.slice(-10) === db.slice(-10);
  }
  return false;
}

export function findDuplicateCustomerByPhone(
  customers: Customer[],
  mobile: string,
  whatsappNo?: string,
  excludeCustomerId?: string
): DuplicateMatch | null {
  const targetMobile = normalizePhone(mobile);
  const targetWa = normalizePhone(whatsappNo || '');

  if (!targetMobile && !targetWa) {
    return null;
  }

  for (const c of customers) {
    if (excludeCustomerId && c.CustomerID === excludeCustomerId) {
      continue;
    }

    const mobileMatch =
      targetMobile.length >= 7 &&
      (phonesMatch(c.Mobile, targetMobile) || phonesMatch(c.WhatsAppNo, targetMobile));
    const waMatch =
      targetWa.length >= 7 &&
      (phonesMatch(c.WhatsAppNo, targetWa) || phonesMatch(c.Mobile, targetWa));

    if (mobileMatch || waMatch) {
      return {
        CustomerID: c.CustomerID,
        Name: c.Name,
        Mobile: c.Mobile,
        WhatsAppNo: c.WhatsAppNo,
        Status: c.Status,
      };
    }
  }

  return null;
}

export function getLocalIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysIsoDate(baseIsoDate: string, days: number): string {
  const [y, m, d] = baseIsoDate.split('-').map((n) => Number.parseInt(n, 10));
  const dt = new Date(y, m - 1, d + days);
  return getLocalIsoDate(dt);
}

export type FollowUpUrgency = 'overdue' | 'today' | 'upcoming' | 'none';

export function classifyFollowUp(
  nextFollowUp: string,
  status: string,
  todayIso: string
): FollowUpUrgency {
  if (!nextFollowUp || !/^\d{4}-\d{2}-\d{2}$/.test(nextFollowUp)) {
    return 'none';
  }
  const closed = status === 'Converted' || status === 'Rejected' || status === 'Inactive';
  if (closed) {
    return 'none';
  }
  if (nextFollowUp < todayIso) {
    return 'overdue';
  }
  if (nextFollowUp === todayIso) {
    return 'today';
  }
  return 'upcoming';
}

export function deriveStatusFromFeedback(
  currentStatus: string,
  feedbackResult: string,
  explicitStatus?: string
): string {
  if (explicitStatus && explicitStatus.trim() !== '') {
    return explicitStatus.trim();
  }
  const normalized = feedbackResult.trim().toLowerCase();
  if (normalized === 'converted') return 'Converted';
  if (normalized === 'rejected' || normalized === 'not interested') return 'Rejected';
  if (normalized === 'interested') return 'Interested';
  if (normalized === 'call later' || normalized === 'no answer') {
    return currentStatus === 'New' ? 'Pending' : currentStatus;
  }
  return currentStatus;
}

export function renderTemplateMessage(
  templateText: string,
  customer: Pick<Customer, 'Name' | 'Mobile' | 'CustomerID' | 'Source' | 'NextFollowUp'>
): string {
  return templateText
    .replace(/\{Customer Name\}/gi, customer.Name || '')
    .replace(/\{Name\}/gi, customer.Name || '')
    .replace(/\{Mobile\}/gi, customer.Mobile || '')
    .replace(/\{CustomerID\}/gi, customer.CustomerID || '')
    .replace(/\{Source\}/gi, customer.Source || '')
    .replace(/\{NextFollowUp\}/gi, customer.NextFollowUp || '');
}

export function buildWhatsAppUrl(
  rawPhone: string,
  message: string,
  defaultCountryCode = '91'
): string {
  let digits = normalizePhone(rawPhone);
  if (digits.length === 10 && defaultCountryCode) {
    digits = `${normalizePhone(defaultCountryCode)}${digits}`;
  }
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${digits}?text=${encoded}`;
}

export function validateCustomerInput(input: Partial<Customer>): string[] {
  const errors: string[] = [];
  if (!input.Name || input.Name.trim().length < 2) {
    errors.push('Customer name is required (minimum 2 characters).');
  }
  if (!input.Mobile || !isValidPhone(input.Mobile)) {
    errors.push('A valid mobile number (7 to 15 digits) is required.');
  }
  if (input.WhatsAppNo && input.WhatsAppNo.trim() !== '' && !isValidPhone(input.WhatsAppNo)) {
    errors.push('WhatsApp number must be 7 to 15 digits.');
  }
  if (!input.Source || input.Source.trim() === '') {
    errors.push('Enquiry source is required.');
  }
  if (
    input.NextFollowUp &&
    input.NextFollowUp.trim() !== '' &&
    !/^\d{4}-\d{2}-\d{2}$/.test(input.NextFollowUp.trim())
  ) {
    errors.push('Next follow-up date must be in YYYY-MM-DD format.');
  }
  return errors;
}

export function sortCustomers(
  list: Customer[],
  sortBy: 'newest' | 'name' | 'followup'
): Customer[] {
  const copy = [...list];
  if (sortBy === 'name') {
    return copy.sort((a, b) => a.Name.localeCompare(b.Name));
  }
  if (sortBy === 'followup') {
    return copy.sort((a, b) => {
      if (!a.NextFollowUp && !b.NextFollowUp) return 0;
      if (!a.NextFollowUp) return 1;
      if (!b.NextFollowUp) return -1;
      return a.NextFollowUp.localeCompare(b.NextFollowUp);
    });
  }
  // newest: descending EnquiryDate, then descending CustomerID
  return copy.sort((a, b) => {
    const dateCmp = (b.EnquiryDate || '').localeCompare(a.EnquiryDate || '');
    if (dateCmp !== 0) return dateCmp;
    return b.CustomerID.localeCompare(a.CustomerID);
  });
}

export function filterCustomers(
  customers: Customer[],
  query: string,
  statusFilter: string,
  todayIso: string
): Customer[] {
  const q = query.trim().toLowerCase();
  return customers.filter((c) => {
    if (statusFilter === 'DueFollowUp') {
      const u = classifyFollowUp(c.NextFollowUp, c.Status, todayIso);
      if (u !== 'overdue' && u !== 'today') return false;
    } else if (statusFilter !== 'All' && c.Status !== statusFilter) {
      return false;
    }

    if (!q) return true;
    return (
      c.CustomerID.toLowerCase().includes(q) ||
      c.Name.toLowerCase().includes(q) ||
      c.Mobile.toLowerCase().includes(q) ||
      c.WhatsAppNo.toLowerCase().includes(q) ||
      c.Status.toLowerCase().includes(q) ||
      c.Source.toLowerCase().includes(q) ||
      c.Remarks.toLowerCase().includes(q) ||
      c.Address.toLowerCase().includes(q)
    );
  });
}

export function getCustomerTimeline(
  customerId: string,
  activities: Activity[],
  appointments: Appointment[]
): Array<
  | { kind: 'activity'; id: string; dateTime: string; title: string; subtitle: string; badge: string }
  | { kind: 'appointment'; id: string; dateTime: string; title: string; subtitle: string; badge: string }
> {
  const actItems = activities
    .filter((a) => a.CustomerID === customerId)
    .map((a) => ({
      kind: 'activity' as const,
      id: a.ActivityID,
      dateTime: a.DateTime,
      title: `${a.Type} · ${a.Result}`,
      subtitle: a.Notes,
      badge: a.Type,
    }));

  const aptItems = appointments
    .filter((ap) => ap.CustomerID === customerId)
    .map((ap) => ({
      kind: 'appointment' as const,
      id: ap.AppointmentID,
      dateTime: ap.DateTime,
      title: `Appointment · ${ap.Purpose}`,
      subtitle: `${ap.Location || 'Office'} (${ap.Status})`,
      badge: 'Appointment',
    }));

  return [...actItems, ...aptItems].sort((a, b) => b.dateTime.localeCompare(a.dateTime));
}
