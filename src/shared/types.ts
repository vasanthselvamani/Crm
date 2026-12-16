export type CustomerStatus =
  | 'New'
  | 'Pending'
  | 'Interested'
  | 'Converted'
  | 'Rejected'
  | 'Inactive'
  | string;

export interface Customer {
  CustomerID: string;
  Name: string;
  Mobile: string;
  WhatsAppNo: string;
  Address: string;
  Type: string;
  Source: string;
  EnquiryDate: string;
  Status: CustomerStatus;
  AssignedTo: string;
  NextFollowUp: string;
  Remarks: string;
}

export interface Activity {
  ActivityID: string;
  CustomerID: string;
  Type: string;
  DateTime: string;
  Result: string;
  Notes: string;
}

export interface Appointment {
  AppointmentID: string;
  CustomerID: string;
  DateTime: string;
  Location: string;
  Purpose: string;
  Status: string;
}

export interface MessageTemplate {
  id: number;
  name: string;
  text: string;
}

export interface MessageTemplatesFile {
  version: string;
  templates: MessageTemplate[];
}

export interface AppConfig {
  version: string;
  defaultCountryCode: string;
  customerTypes: string[];
  enquirySources: string[];
  statuses: string[];
  feedbackCategories: string[];
  lastIds: {
    customer: number;
    activity: number;
    appointment: number;
  };
}

export interface BootstrapPayload {
  customers: Customer[];
  activities: Activity[];
  appointments: Appointment[];
  templates: MessageTemplate[];
  config: AppConfig;
  serverToday: string;
}

export interface CustomerInput {
  Name: string;
  Mobile: string;
  WhatsAppNo?: string;
  Address?: string;
  Type: string;
  Source: string;
  EnquiryDate?: string;
  Status?: string;
  AssignedTo?: string;
  NextFollowUp?: string;
  Remarks?: string;
}

export interface FeedbackInput {
  type: string;
  result: string;
  notes: string;
  nextFollowUp?: string;
  updateStatus?: string;
}

export interface AppointmentInput {
  CustomerID: string;
  DateTime: string;
  Location: string;
  Purpose: string;
  Status?: string;
}

export interface DuplicateMatch {
  CustomerID: string;
  Name: string;
  Mobile: string;
  WhatsAppNo: string;
  Status: string;
}

export interface ImportResult {
  importedCount: number;
  skippedCount: number;
  duplicateWarnings: string[];
  errors: string[];
}
