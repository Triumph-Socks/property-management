export type Currency = "LKR" | "USD";

export type ViewId =
  | "dashboard"
  | "properties"
  | "tenants"
  | "invoices"
  | "maintenance"
  | "owners"
  | "notices"
  | "blueprint";

export interface Landlord {
  id: string;
  name: string;
  entity?: string;
  city: string;
  country: string;
  email: string;
  phone: string;
  payoutCurrency: Currency;
  resident: boolean;
}

export type PropertyType = "apartment" | "house" | "commercial" | "annex";

export interface Property {
  id: string;
  name: string;
  type: PropertyType;
  address: string;
  city: string;
  landlordId: string;
  cmaRegistered?: boolean;
  valueLkr: number;
}

export type UnitStatus = "occupied" | "vacant" | "notice";

export interface Unit {
  id: string;
  propertyId: string;
  label: string;
  kind: "residential" | "commercial";
  bedrooms?: number;
  baths?: number;
  areaSqft: number;
  monthlyRent: number;
  rentCurrency: Currency;
  status: UnitStatus;
  tenantId?: string;
  meterNo: string;
  maintFeeLkr: number;
}

export interface Tenant {
  id: string;
  name: string;
  nic?: string;
  passport?: string;
  phone: string;
  email: string;
  employer?: string;
  emergency: { name: string; phone: string };
  policeRegistered: boolean;
  docs: number;
  since: string;
}

export type LeaseStatus = "active" | "expiring" | "expired";

export interface Lease {
  id: string;
  ref: string;
  tenantId: string;
  unitId: string;
  start: string;
  end: string;
  termMonths: number;
  monthlyRent: number;
  currency: Currency;
  keyMoney: number;
  stampDuty: number;
  stampDutyPaid: boolean;
  notarized: boolean;
  notarizedOn?: string;
  attestationNo?: string;
  status: LeaseStatus;
}

export interface KeyMoneyEntry {
  id: string;
  leaseId: string;
  date: string;
  kind: "held" | "deduction" | "refund" | "top_up";
  amount: number;
  note: string;
  ref: string;
}

export type ReadingKind = "electricity" | "water";

export interface MeterReading {
  id: string;
  unitId: string;
  kind: ReadingKind;
  period: string;
  prev: number;
  curr: number;
  units: number;
  capturedOn: string;
}

export type ItemKind = "rent" | "electricity" | "water" | "maintenance" | "late_fee";

export interface InvoiceItem {
  kind: ItemKind;
  label: string;
  detail?: string;
  qty?: number;
  rate?: number;
  amount: number;
}

export type InvoiceStatus = "draft" | "sent" | "paid" | "partial" | "overdue";

export interface Invoice {
  id: string;
  number: string;
  unitId: string;
  tenantId: string;
  leaseId: string;
  period: string;
  issuedOn: string;
  dueOn: string;
  currency: Currency;
  fxSnapshot: number;
  items: InvoiceItem[];
  subtotal: number;
  lateFee: number;
  total: number;
  status: InvoiceStatus;
}

export type PayMethod = "bank_transfer" | "slips" | "cash" | "card";

export interface Payment {
  id: string;
  receiptNo: string;
  invoiceId: string;
  amount: number;
  method: PayMethod;
  ref?: string;
  paidOn: string;
}

export type TicketPriority = "low" | "medium" | "high" | "critical";
export type TicketStatus = "open" | "assigned" | "in_progress" | "done";

export interface Ticket {
  id: string;
  code: string;
  unitId: string;
  category: string;
  title: string;
  detail: string;
  priority: TicketPriority;
  status: TicketStatus;
  vendorId?: string;
  estimate?: number;
  actual?: number;
  raisedOn: string;
  photos: number;
  slaHours: number;
}

export interface Vendor {
  id: string;
  name: string;
  trade: string;
  phone: string;
  rating: number;
  jobs: number;
  verified: boolean;
}

export type SmsKind = "reminder" | "receipt" | "notice";

export interface SmsEntry {
  id: string;
  at: string;
  channel: "Dialog BizCRM" | "Mobitel SMS";
  kind: SmsKind;
  to: string;
  msisdn: string;
  body: string;
  segments: number;
}

export interface Activity {
  id: string;
  at: string;
  icon: "payment" | "sms" | "ticket" | "lease" | "notice" | "system";
  text: string;
}

export interface Nav {
  view: ViewId;
  invoiceId: string | null;
  tenantId: string | null;
  noticeTenantId: string | null;
  invoiceFilter: "all" | InvoiceStatus;
}

export interface Toast {
  id: number;
  text: string;
  tone: "ok" | "warn" | "err";
}
