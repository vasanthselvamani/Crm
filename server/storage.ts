import fs from 'node:fs';
import path from 'node:path';
import {
  ACTIVITY_HEADERS,
  APPOINTMENT_HEADERS,
  CUSTOMER_HEADERS,
  addDaysIsoDate,
  deriveStatusFromFeedback,
  extractMaxNumericId,
  findDuplicateCustomerByPhone,
  formatNextId,
  getLocalIsoDate,
  isValidPhone,
  parseCsvRecords,
  serializeCsv,
  validateCustomerInput,
} from '../src/shared/csv.ts';
import type {
  Activity,
  AppConfig,
  Appointment,
  AppointmentInput,
  BootstrapPayload,
  Customer,
  CustomerInput,
  FeedbackInput,
  ImportResult,
  MessageTemplate,
  MessageTemplatesFile,
} from '../src/shared/types.ts';
import { createZipArchive, extractZipArchive } from './zip.ts';

export class LocalCrmStorage {
  private readonly rootDir: string;
  private readonly dataDir: string;
  private readonly backupsDir: string;
  private readonly configDir: string;
  private writeQueue: Promise<unknown> = Promise.resolve();

  constructor(rootDir: string = process.cwd()) {
    this.rootDir = rootDir;
    this.dataDir = path.join(this.rootDir, 'data');
    this.backupsDir = path.join(this.dataDir, 'backups');
    this.configDir = path.join(this.rootDir, 'config');
    this.ensureInitialized();
  }

  private get customersPath(): string {
    return path.join(this.dataDir, 'customers.csv');
  }

  private get activitiesPath(): string {
    return path.join(this.dataDir, 'activities.csv');
  }

  private get appointmentsPath(): string {
    return path.join(this.dataDir, 'appointments.csv');
  }

  private get configPath(): string {
    return path.join(this.configDir, 'config.json');
  }

  private get templatesPath(): string {
    return path.join(this.configDir, 'message_templates.json');
  }

  private enqueueWrite<T>(task: () => T): Promise<T> {
    const next = this.writeQueue.then(() => task());
    this.writeQueue = next.catch(() => undefined);
    return next;
  }

  private atomicWriteFile(targetPath: string, content: string | Buffer): void {
    const dir = path.dirname(targetPath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
    const fd = fs.openSync(tmpPath, 'w');
    try {
      if (Buffer.isBuffer(content)) {
        fs.writeSync(fd, content);
      } else {
        fs.writeSync(fd, content, 0, 'utf8');
      }
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    fs.renameSync(tmpPath, targetPath);
  }

  private ensureInitialized(): void {
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.mkdirSync(this.backupsDir, { recursive: true });
    fs.mkdirSync(this.configDir, { recursive: true });

    const today = getLocalIsoDate();

    if (!fs.existsSync(this.configPath)) {
      const defaultConfig: AppConfig = {
        version: '1.0',
        defaultCountryCode: '91',
        customerTypes: ['Individual', 'Business'],
        enquirySources: ['Walk-in', 'Referral', 'Online Ad', 'Phone Enquiry', 'Other'],
        statuses: ['New', 'Pending', 'Interested', 'Converted', 'Rejected', 'Inactive'],
        feedbackCategories: [
          'Interested',
          'Not interested',
          'No answer',
          'Call Later',
          'Converted',
          'Rejected',
        ],
        lastIds: {
          customer: 6,
          activity: 7,
          appointment: 4,
        },
      };
      this.atomicWriteFile(this.configPath, JSON.stringify(defaultConfig, null, 2));
    }

    if (!fs.existsSync(this.templatesPath)) {
      const defaultTemplates: MessageTemplatesFile = {
        version: '1.0',
        templates: [
          {
            id: 1,
            name: 'Intro Message',
            text: 'Hello {Name}, thank you for reaching out to us via {Source}. Let us know a convenient time to discuss your requirements.',
          },
          {
            id: 2,
            name: 'Follow-up Reminder',
            text: 'Hi {Name}, checking in regarding your enquiry ({CustomerID}). Happy to answer any questions whenever you are free.',
          },
          {
            id: 3,
            name: 'Appointment Confirmation',
            text: 'Hello {Name}, confirming our upcoming meeting. Please reply if you need to adjust the time.',
          },
        ],
      };
      this.atomicWriteFile(this.templatesPath, JSON.stringify(defaultTemplates, null, 2));
    }

    if (!fs.existsSync(this.customersPath)) {
      const seededCustomers: Customer[] = [
        {
          CustomerID: 'CUS0001',
          Name: 'Ravi Kumar',
          Mobile: '9876543210',
          WhatsAppNo: '9876543210',
          Address: '123 MG Road, Chennai',
          Type: 'Individual',
          Source: 'Walk-in',
          EnquiryDate: addDaysIsoDate(today, -6),
          Status: 'Pending',
          AssignedTo: 'Ananya',
          NextFollowUp: today,
          Remarks: 'Interested in home loan package; requested rate comparison',
        },
        {
          CustomerID: 'CUS0002',
          Name: 'Meera Textiles Pvt Ltd',
          Mobile: '9845011223',
          WhatsAppNo: '9845011223',
          Address: '45 Bazaar Street, Coimbatore',
          Type: 'Business',
          Source: 'Referral',
          EnquiryDate: addDaysIsoDate(today, -4),
          Status: 'Interested',
          AssignedTo: 'Vikram',
          NextFollowUp: addDaysIsoDate(today, 1),
          Remarks: 'Expanding textile unit; evaluating equipment finance',
        },
        {
          CustomerID: 'CUS0003',
          Name: 'Arjun Deshmukh',
          Mobile: '9765432109',
          WhatsAppNo: '9765432109',
          Address: '18 FC Road, Pune',
          Type: 'Individual',
          Source: 'Online Ad',
          EnquiryDate: addDaysIsoDate(today, -9),
          Status: 'Pending',
          AssignedTo: 'Ananya',
          NextFollowUp: addDaysIsoDate(today, -2),
          Remarks: 'Missed previous call; asked to call back in afternoon',
        },
        {
          CustomerID: 'CUS0004',
          Name: 'Kavitha Sundaram',
          Mobile: '9444012345',
          WhatsAppNo: '9444012345',
          Address: '72 Anna Nagar, Chennai',
          Type: 'Individual',
          Source: 'Referral',
          EnquiryDate: addDaysIsoDate(today, -14),
          Status: 'Converted',
          AssignedTo: 'Vikram',
          NextFollowUp: '',
          Remarks: 'Documentation completed and policy issued',
        },
        {
          CustomerID: 'CUS0005',
          Name: 'Apex Hardware Mart',
          Mobile: '9900112233',
          WhatsAppNo: '9900112233',
          Address: '9 Industrial Estate, Bengaluru',
          Type: 'Business',
          Source: 'Phone Enquiry',
          EnquiryDate: addDaysIsoDate(today, -1),
          Status: 'New',
          AssignedTo: 'Ananya',
          NextFollowUp: today,
          Remarks: 'New wholesale account enquiry from trade directory',
        },
        {
          CustomerID: 'CUS0006',
          Name: 'Suresh Menon',
          Mobile: '9895123456',
          WhatsAppNo: '9895123456',
          Address: '31 Marine Drive, Kochi',
          Type: 'Individual',
          Source: 'Online Ad',
          EnquiryDate: addDaysIsoDate(today, -12),
          Status: 'Rejected',
          AssignedTo: 'Vikram',
          NextFollowUp: '',
          Remarks: 'Opted for local bank branch offer',
        },
      ];
      this.atomicWriteFile(this.customersPath, serializeCsv(CUSTOMER_HEADERS, seededCustomers));
    }

    if (!fs.existsSync(this.activitiesPath)) {
      const seededActivities: Activity[] = [
        {
          ActivityID: 'ACT0001',
          CustomerID: 'CUS0001',
          Type: 'Call',
          DateTime: `${addDaysIsoDate(today, -6)}T14:30`,
          Result: 'No answer',
          Notes: 'Left brief callback message',
        },
        {
          ActivityID: 'ACT0002',
          CustomerID: 'CUS0001',
          Type: 'WhatsApp',
          DateTime: `${addDaysIsoDate(today, -5)}T10:15`,
          Result: 'Message Sent',
          Notes: 'Sent Intro Message template with brochure highlights',
        },
        {
          ActivityID: 'ACT0003',
          CustomerID: 'CUS0002',
          Type: 'Call',
          DateTime: `${addDaysIsoDate(today, -3)}T11:45`,
          Result: 'Interested',
          Notes: 'Confirmed budget range and asked for office visit',
        },
        {
          ActivityID: 'ACT0004',
          CustomerID: 'CUS0003',
          Type: 'Call',
          DateTime: `${addDaysIsoDate(today, -4)}T16:20`,
          Result: 'Call Later',
          Notes: 'Busy in transit; asked to follow up this week',
        },
        {
          ActivityID: 'ACT0005',
          CustomerID: 'CUS0004',
          Type: 'Visit',
          DateTime: `${addDaysIsoDate(today, -10)}T15:00`,
          Result: 'Converted',
          Notes: 'Signed agreement at branch desk',
        },
        {
          ActivityID: 'ACT0006',
          CustomerID: 'CUS0005',
          Type: 'WhatsApp',
          DateTime: `${addDaysIsoDate(today, -1)}T17:10`,
          Result: 'Message Sent',
          Notes: 'Shared catalog overview via WhatsApp',
        },
        {
          ActivityID: 'ACT0007',
          CustomerID: 'CUS0006',
          Type: 'Call',
          DateTime: `${addDaysIsoDate(today, -8)}T12:00`,
          Result: 'Not interested',
          Notes: 'Proceeding with existing bank',
        },
      ];
      this.atomicWriteFile(this.activitiesPath, serializeCsv(ACTIVITY_HEADERS, seededActivities));
    }

    if (!fs.existsSync(this.appointmentsPath)) {
      const seededAppointments: Appointment[] = [
        {
          AppointmentID: 'APT0001',
          CustomerID: 'CUS0001',
          DateTime: `${today}T15:30`,
          Location: 'Head Office, Cabin 2',
          Purpose: 'Home Loan Eligibility Review',
          Status: 'Scheduled',
        },
        {
          AppointmentID: 'APT0002',
          CustomerID: 'CUS0002',
          DateTime: `${addDaysIsoDate(today, 1)}T11:00`,
          Location: '45 Bazaar Street, Coimbatore',
          Purpose: 'On-site Equipment Finance Quote',
          Status: 'Scheduled',
        },
        {
          AppointmentID: 'APT0003',
          CustomerID: 'CUS0005',
          DateTime: `${addDaysIsoDate(today, 2)}T16:00`,
          Location: '9 Industrial Estate, Bengaluru',
          Purpose: 'Credit Line Onboarding',
          Status: 'Scheduled',
        },
        {
          AppointmentID: 'APT0004',
          CustomerID: 'CUS0004',
          DateTime: `${addDaysIsoDate(today, -10)}T15:00`,
          Location: 'Anna Nagar Branch',
          Purpose: 'Final Documentation Sign-off',
          Status: 'Completed',
        },
      ];
      this.atomicWriteFile(
        this.appointmentsPath,
        serializeCsv(APPOINTMENT_HEADERS, seededAppointments)
      );
    }
  }

  readConfig(): AppConfig {
    const raw = fs.readFileSync(this.configPath, 'utf8');
    return JSON.parse(raw) as AppConfig;
  }

  readTemplates(): MessageTemplate[] {
    const raw = fs.readFileSync(this.templatesPath, 'utf8');
    const parsed = JSON.parse(raw) as MessageTemplatesFile;
    return parsed.templates || [];
  }

  readCustomers(): Customer[] {
    if (!fs.existsSync(this.customersPath)) return [];
    const raw = fs.readFileSync(this.customersPath, 'utf8');
    return parseCsvRecords<Record<string, string>>(raw, CUSTOMER_HEADERS)
      .records as unknown as Customer[];
  }

  readActivities(): Activity[] {
    if (!fs.existsSync(this.activitiesPath)) return [];
    const raw = fs.readFileSync(this.activitiesPath, 'utf8');
    return parseCsvRecords<Record<string, string>>(raw, ACTIVITY_HEADERS)
      .records as unknown as Activity[];
  }

  readAppointments(): Appointment[] {
    if (!fs.existsSync(this.appointmentsPath)) return [];
    const raw = fs.readFileSync(this.appointmentsPath, 'utf8');
    return parseCsvRecords<Record<string, string>>(raw, APPOINTMENT_HEADERS)
      .records as unknown as Appointment[];
  }

  getBootstrap(): BootstrapPayload {
    return {
      customers: this.readCustomers(),
      activities: this.readActivities(),
      appointments: this.readAppointments(),
      templates: this.readTemplates(),
      config: this.readConfig(),
      serverToday: getLocalIsoDate(),
    };
  }

  private saveCustomers(customers: Customer[]): void {
    this.atomicWriteFile(this.customersPath, serializeCsv(CUSTOMER_HEADERS, customers));
  }

  private saveActivities(activities: Activity[]): void {
    this.atomicWriteFile(this.activitiesPath, serializeCsv(ACTIVITY_HEADERS, activities));
  }

  private saveAppointments(appointments: Appointment[]): void {
    this.atomicWriteFile(
      this.appointmentsPath,
      serializeCsv(APPOINTMENT_HEADERS, appointments)
    );
  }

  private saveConfig(config: AppConfig): void {
    this.atomicWriteFile(this.configPath, JSON.stringify(config, null, 2));
  }

  private saveTemplates(templates: MessageTemplate[]): void {
    const file: MessageTemplatesFile = {
      version: '1.0',
      templates,
    };
    this.atomicWriteFile(this.templatesPath, JSON.stringify(file, null, 2));
  }

  async createCustomer(
    input: CustomerInput,
    forceDuplicate = false
  ): Promise<
    | { ok: true; customer: Customer }
    | { ok: false; status: number; errors: string[]; duplicate?: ReturnType<typeof findDuplicateCustomerByPhone> }
  > {
    return this.enqueueWrite(() => {
      const errors = validateCustomerInput(input);
      if (errors.length > 0) {
        return { ok: false as const, status: 400, errors };
      }

      const customers = this.readCustomers();
      const duplicate = findDuplicateCustomerByPhone(
        customers,
        input.Mobile,
        input.WhatsAppNo || input.Mobile
      );
      if (duplicate && !forceDuplicate) {
        return {
          ok: false as const,
          status: 409,
          errors: [
            `Customer with this phone number already exists: ${duplicate.CustomerID} (${duplicate.Name}).`,
          ],
          duplicate,
        };
      }

      const config = this.readConfig();
      const maxExisting = extractMaxNumericId(
        customers.map((c) => c.CustomerID),
        'CUS'
      );
      const baseNum = Math.max(config.lastIds?.customer ?? 0, maxExisting);
      const nextId = formatNextId('CUS', baseNum);

      const newCustomer: Customer = {
        CustomerID: nextId,
        Name: input.Name.trim(),
        Mobile: input.Mobile.trim(),
        WhatsAppNo: (input.WhatsAppNo || input.Mobile).trim(),
        Address: (input.Address || '').trim(),
        Type: input.Type || config.customerTypes[0] || 'Individual',
        Source: input.Source.trim(),
        EnquiryDate: input.EnquiryDate?.trim() || getLocalIsoDate(),
        Status: input.Status?.trim() || 'New',
        AssignedTo: (input.AssignedTo || '').trim(),
        NextFollowUp: (input.NextFollowUp || '').trim(),
        Remarks: (input.Remarks || '').trim(),
      };

      customers.push(newCustomer);
      this.saveCustomers(customers);

      config.lastIds = {
        ...config.lastIds,
        customer: baseNum + 1,
      };
      this.saveConfig(config);

      return { ok: true as const, customer: newCustomer };
    });
  }

  async updateCustomer(
    customerId: string,
    input: Partial<CustomerInput>,
    forceDuplicate = false
  ): Promise<
    | { ok: true; customer: Customer }
    | { ok: false; status: number; errors: string[]; duplicate?: ReturnType<typeof findDuplicateCustomerByPhone> }
  > {
    return this.enqueueWrite(() => {
      const customers = this.readCustomers();
      const idx = customers.findIndex((c) => c.CustomerID === customerId);
      if (idx === -1) {
        return { ok: false as const, status: 404, errors: [`Customer ${customerId} not found.`] };
      }

      const merged: Customer = {
        ...customers[idx],
        ...input,
        CustomerID: customerId,
        Name: (input.Name ?? customers[idx].Name).trim(),
        Mobile: (input.Mobile ?? customers[idx].Mobile).trim(),
        WhatsAppNo: (input.WhatsAppNo ?? customers[idx].WhatsAppNo).trim(),
        Address: (input.Address ?? customers[idx].Address).trim(),
        AssignedTo: (input.AssignedTo ?? customers[idx].AssignedTo).trim(),
        NextFollowUp: (input.NextFollowUp ?? customers[idx].NextFollowUp).trim(),
        Remarks: (input.Remarks ?? customers[idx].Remarks).trim(),
      };

      const errors = validateCustomerInput(merged);
      if (errors.length > 0) {
        return { ok: false as const, status: 400, errors };
      }

      const duplicate = findDuplicateCustomerByPhone(
        customers,
        merged.Mobile,
        merged.WhatsAppNo,
        customerId
      );
      if (duplicate && !forceDuplicate) {
        return {
          ok: false as const,
          status: 409,
          errors: [
            `Another customer uses this phone number: ${duplicate.CustomerID} (${duplicate.Name}).`,
          ],
          duplicate,
        };
      }

      customers[idx] = merged;
      this.saveCustomers(customers);
      return { ok: true as const, customer: merged };
    });
  }

  async deleteOrArchiveCustomer(
    customerId: string,
    mode: 'archive' | 'delete'
  ): Promise<{ ok: true } | { ok: false; status: number; errors: string[] }> {
    return this.enqueueWrite(() => {
      const customers = this.readCustomers();
      const idx = customers.findIndex((c) => c.CustomerID === customerId);
      if (idx === -1) {
        return { ok: false as const, status: 404, errors: [`Customer ${customerId} not found.`] };
      }

      if (mode === 'archive') {
        customers[idx] = {
          ...customers[idx],
          Status: 'Inactive',
          NextFollowUp: '',
        };
        this.saveCustomers(customers);
        return { ok: true as const };
      }

      const nextCustomers = customers.filter((c) => c.CustomerID !== customerId);
      const nextActivities = this.readActivities().filter((a) => a.CustomerID !== customerId);
      const nextAppointments = this.readAppointments().filter(
        (ap) => ap.CustomerID !== customerId
      );

      this.saveCustomers(nextCustomers);
      this.saveActivities(nextActivities);
      this.saveAppointments(nextAppointments);
      return { ok: true as const };
    });
  }

  async addCustomerFeedback(
    customerId: string,
    input: FeedbackInput
  ): Promise<
    | { ok: true; activity: Activity; customer: Customer }
    | { ok: false; status: number; errors: string[] }
  > {
    return this.enqueueWrite(() => {
      const customers = this.readCustomers();
      const idx = customers.findIndex((c) => c.CustomerID === customerId);
      if (idx === -1) {
        return { ok: false as const, status: 404, errors: [`Customer ${customerId} not found.`] };
      }

      if (!input.type?.trim() || !input.result?.trim()) {
        return {
          ok: false as const,
          status: 400,
          errors: ['Interaction type and outcome result are required.'],
        };
      }

      const config = this.readConfig();
      const activities = this.readActivities();
      const maxAct = extractMaxNumericId(
        activities.map((a) => a.ActivityID),
        'ACT'
      );
      const baseAct = Math.max(config.lastIds?.activity ?? 0, maxAct);
      const nextActId = formatNextId('ACT', baseAct);

      const now = new Date();
      const isoDateTime = `${getLocalIsoDate(now)}T${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      const newActivity: Activity = {
        ActivityID: nextActId,
        CustomerID: customerId,
        Type: input.type.trim(),
        DateTime: isoDateTime,
        Result: input.result.trim(),
        Notes: (input.notes || '').trim(),
      };

      activities.push(newActivity);
      this.saveActivities(activities);

      const updatedStatus = deriveStatusFromFeedback(
        customers[idx].Status,
        input.result,
        input.updateStatus
      );
      const updatedCustomer: Customer = {
        ...customers[idx],
        Status: updatedStatus,
        NextFollowUp:
          input.nextFollowUp !== undefined ? input.nextFollowUp.trim() : customers[idx].NextFollowUp,
      };
      customers[idx] = updatedCustomer;
      this.saveCustomers(customers);

      config.lastIds = {
        ...config.lastIds,
        activity: baseAct + 1,
      };
      this.saveConfig(config);

      return { ok: true as const, activity: newActivity, customer: updatedCustomer };
    });
  }

  async createAppointment(
    input: AppointmentInput
  ): Promise<
    | { ok: true; appointment: Appointment; activity: Activity }
    | { ok: false; status: number; errors: string[] }
  > {
    return this.enqueueWrite(() => {
      const customers = this.readCustomers();
      const customer = customers.find((c) => c.CustomerID === input.CustomerID);
      if (!customer) {
        return {
          ok: false as const,
          status: 404,
          errors: [`Customer ${input.CustomerID} not found.`],
        };
      }

      if (!input.DateTime?.trim() || !input.Purpose?.trim()) {
        return {
          ok: false as const,
          status: 400,
          errors: ['Appointment date/time and purpose are required.'],
        };
      }

      const config = this.readConfig();
      const appointments = this.readAppointments();
      const maxApt = extractMaxNumericId(
        appointments.map((a) => a.AppointmentID),
        'APT'
      );
      const baseApt = Math.max(config.lastIds?.appointment ?? 0, maxApt);
      const nextAptId = formatNextId('APT', baseApt);

      const newAppointment: Appointment = {
        AppointmentID: nextAptId,
        CustomerID: input.CustomerID,
        DateTime: input.DateTime.trim(),
        Location: (input.Location || 'Head Office').trim(),
        Purpose: input.Purpose.trim(),
        Status: input.Status?.trim() || 'Scheduled',
      };
      appointments.push(newAppointment);
      this.saveAppointments(appointments);

      const activities = this.readActivities();
      const maxAct = extractMaxNumericId(
        activities.map((a) => a.ActivityID),
        'ACT'
      );
      const baseAct = Math.max(config.lastIds?.activity ?? 0, maxAct);
      const nextActId = formatNextId('ACT', baseAct);

      const now = new Date();
      const nowStamp = `${getLocalIsoDate(now)}T${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const newActivity: Activity = {
        ActivityID: nextActId,
        CustomerID: input.CustomerID,
        Type: 'Appointment',
        DateTime: nowStamp,
        Result: 'Scheduled',
        Notes: `${newAppointment.Purpose} on ${newAppointment.DateTime.replace('T', ' ')} at ${newAppointment.Location}`,
      };
      activities.push(newActivity);
      this.saveActivities(activities);

      config.lastIds = {
        ...config.lastIds,
        appointment: baseApt + 1,
        activity: baseAct + 1,
      };
      this.saveConfig(config);

      return { ok: true as const, appointment: newAppointment, activity: newActivity };
    });
  }

  async updateAppointmentStatus(
    appointmentId: string,
    status: string
  ): Promise<{ ok: true; appointment: Appointment } | { ok: false; status: number; errors: string[] }> {
    return this.enqueueWrite(() => {
      const appointments = this.readAppointments();
      const idx = appointments.findIndex((a) => a.AppointmentID === appointmentId);
      if (idx === -1) {
        return {
          ok: false as const,
          status: 404,
          errors: [`Appointment ${appointmentId} not found.`],
        };
      }
      appointments[idx] = {
        ...appointments[idx],
        Status: status.trim(),
      };
      this.saveAppointments(appointments);
      return { ok: true as const, appointment: appointments[idx] };
    });
  }

  async updateTemplates(templates: MessageTemplate[]): Promise<MessageTemplate[]> {
    return this.enqueueWrite(() => {
      const sanitized = templates
        .filter((t) => t.name.trim() !== '' && t.text.trim() !== '')
        .map((t, index) => ({
          id: t.id || index + 1,
          name: t.name.trim(),
          text: t.text.trim(),
        }));
      this.saveTemplates(sanitized);
      return sanitized;
    });
  }

  async updateConfig(partial: Partial<AppConfig>): Promise<AppConfig> {
    return this.enqueueWrite(() => {
      const current = this.readConfig();
      const next: AppConfig = {
        ...current,
        ...partial,
        version: current.version,
        lastIds: current.lastIds,
      };
      this.saveConfig(next);
      return next;
    });
  }

  async importCustomersCsv(
    csvText: string,
    mode: 'append' | 'replace'
  ): Promise<ImportResult> {
    return this.enqueueWrite(() => {
      const { records, errors } = parseCsvRecords<Record<string, string>>(
        csvText,
        CUSTOMER_HEADERS
      );

      if (records.length === 0 && errors.length === 0) {
        return {
          importedCount: 0,
          skippedCount: 0,
          duplicateWarnings: [],
          errors: ['CSV file contained no customer rows.'],
        };
      }

      const config = this.readConfig();
      const existing = mode === 'replace' ? [] : this.readCustomers();
      let maxNum = Math.max(
        mode === 'replace' ? 0 : config.lastIds?.customer ?? 0,
        extractMaxNumericId(
          existing.map((c) => c.CustomerID),
          'CUS'
        )
      );

      const duplicateWarnings: string[] = [];
      let importedCount = 0;
      let skippedCount = 0;
      const today = getLocalIsoDate();

      for (let i = 0; i < records.length; i += 1) {
        const row = records[i];
        const name = (row.Name || '').trim();
        const mobile = (row.Mobile || '').trim();
        if (!name || !isValidPhone(mobile)) {
          skippedCount += 1;
          errors.push(`Row ${i + 2}: missing valid Name or Mobile.`);
          continue;
        }

        const dup = findDuplicateCustomerByPhone(existing, mobile, row.WhatsAppNo);
        if (dup) {
          duplicateWarnings.push(
            `Row ${i + 2} (${name}) shares phone ${mobile} with ${dup.CustomerID} (${dup.Name}).`
          );
        }

        let customerId = (row.CustomerID || '').trim();
        if (!customerId || existing.some((c) => c.CustomerID === customerId)) {
          maxNum += 1;
          customerId = formatNextId('CUS', maxNum - 1);
        } else {
          const parsedMax = extractMaxNumericId([customerId], 'CUS');
          if (parsedMax > maxNum) maxNum = parsedMax;
        }

        existing.push({
          CustomerID: customerId,
          Name: name,
          Mobile: mobile,
          WhatsAppNo: (row.WhatsAppNo || mobile).trim(),
          Address: (row.Address || '').trim(),
          Type: (row.Type || config.customerTypes[0] || 'Individual').trim(),
          Source: (row.Source || 'Other').trim(),
          EnquiryDate: (row.EnquiryDate || today).trim(),
          Status: (row.Status || 'New').trim(),
          AssignedTo: (row.AssignedTo || '').trim(),
          NextFollowUp: (row.NextFollowUp || '').trim(),
          Remarks: (row.Remarks || '').trim(),
        });
        importedCount += 1;
      }

      this.saveCustomers(existing);
      config.lastIds = {
        ...config.lastIds,
        customer: maxNum,
      };
      this.saveConfig(config);

      return {
        importedCount,
        skippedCount,
        duplicateWarnings,
        errors,
      };
    });
  }

  exportCsv(entity: 'customers' | 'activities' | 'appointments'): {
    filename: string;
    content: string;
  } {
    if (entity === 'activities') {
      return {
        filename: 'activities.csv',
        content: serializeCsv(ACTIVITY_HEADERS, this.readActivities()),
      };
    }
    if (entity === 'appointments') {
      return {
        filename: 'appointments.csv',
        content: serializeCsv(APPOINTMENT_HEADERS, this.readAppointments()),
      };
    }
    return {
      filename: 'customers.csv',
      content: serializeCsv(CUSTOMER_HEADERS, this.readCustomers()),
    };
  }

  createBackupZip(): { filename: string; buffer: Buffer } {
    const now = new Date();
    const stamp = `${getLocalIsoDate(now)}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
    const filename = `crm-backup-${stamp}.zip`;

    const buffer = createZipArchive([
      { name: 'data/customers.csv', content: fs.readFileSync(this.customersPath) },
      { name: 'data/activities.csv', content: fs.readFileSync(this.activitiesPath) },
      { name: 'data/appointments.csv', content: fs.readFileSync(this.appointmentsPath) },
      { name: 'config/config.json', content: fs.readFileSync(this.configPath) },
      { name: 'config/message_templates.json', content: fs.readFileSync(this.templatesPath) },
    ]);

    this.atomicWriteFile(path.join(this.backupsDir, filename), buffer);
    return { filename, buffer };
  }

  async restoreFromBackupZip(zipBuffer: Buffer): Promise<{
    restoredFiles: string[];
  }> {
    return this.enqueueWrite(() => {
      const entries = extractZipArchive(zipBuffer);
      const allowedMap = new Map<string, string>([
        ['data/customers.csv', this.customersPath],
        ['customers.csv', this.customersPath],
        ['data/activities.csv', this.activitiesPath],
        ['activities.csv', this.activitiesPath],
        ['data/appointments.csv', this.appointmentsPath],
        ['appointments.csv', this.appointmentsPath],
        ['config/config.json', this.configPath],
        ['config.json', this.configPath],
        ['config/message_templates.json', this.templatesPath],
        ['message_templates.json', this.templatesPath],
      ]);

      const restoredFiles: string[] = [];
      for (const entry of entries) {
        const cleanName = entry.name.replace(/\\/g, '/').replace(/^\.\//, '');
        const dest = allowedMap.get(cleanName);
        if (!dest) continue;

        if (cleanName.endsWith('.json')) {
          // Validate JSON before overwriting
          JSON.parse(entry.content.toString('utf8'));
        }
        this.atomicWriteFile(dest, entry.content);
        restoredFiles.push(cleanName);
      }

      if (restoredFiles.length === 0) {
        throw new Error(
          'Backup ZIP did not contain recognizable CRM files (customers.csv, activities.csv, appointments.csv, config.json, message_templates.json).'
        );
      }

      return { restoredFiles };
    });
  }
}
