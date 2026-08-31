export const PRISMA_SCHEMA = `// schema.prisma — LankaRent OS
// PostgreSQL 16 · Prisma ORM · multi-property, multi-currency tenancy ledger

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Currency        { LKR USD }
enum UnitStatus      { OCCUPIED VACANT NOTICE }
enum LeaseStatus     { ACTIVE EXPIRING EXPIRED TERMINATED }
enum InvoiceStatus   { DRAFT SENT PAID PARTIAL OVERDUE }
enum PayMethod       { BANK_TRANSFER SLIPS CEFT CASH CARD }
enum TicketPriority  { LOW MEDIUM HIGH CRITICAL }
enum TicketStatus    { OPEN ASSIGNED IN_PROGRESS DONE CANCELLED }
enum ReadingKind     { ELECTRICITY WATER }
enum KeyMoneyKind    { HELD TOP_UP DEDUCTION REFUND }

model Landlord {
  id              String     @id @default(cuid())
  name            String
  entityName      String?
  residentInLK    Boolean    @default(false)
  country         String
  email           String     @unique
  phone           String
  payoutCurrency  Currency   @default(USD)   // NRSL owners are paid out in USD
  nic             String?
  passport        String?
  properties      Property[]
  createdAt       DateTime   @default(now())
}

model Property {
  id            String       @id @default(cuid())
  landlord      Landlord     @relation(fields: [landlordId], references: [id])
  landlordId    String
  name          String
  type          String       // apartment | house | commercial | annex
  address       String
  city          String
  cmaRegistered Boolean      @default(false) // Condominium Management Authority
  valueLkr      Decimal      @db.Decimal(15, 2)
  units         Unit[]
  tickets       MaintenanceTicket[]
  @@index([landlordId])
}

model Unit {
  id            String       @id @default(cuid())
  property      Property     @relation(fields: [propertyId], references: [id])
  propertyId    String
  label         String       // "A-03", "Shop W-01"
  kind          String       // residential | commercial
  bedrooms      Int?
  areaSqft      Int
  monthlyRent   Decimal      @db.Decimal(12, 2)
  rentCurrency  Currency     @default(LKR)
  maintFeeLkr   Decimal      @default(0) @db.Decimal(10, 2) // CMA dues + sinking fund
  cebSubMeter   String?
  status        UnitStatus   @default(VACANT)
  tenant        Tenant?      @relation(fields: [tenantId], references: [id])
  tenantId      String?      @unique
  leases        LeaseAgreement[]
  readings      UtilityReading[]
  invoices      RentInvoice[]
  tickets       MaintenanceTicket[]
  @@index([propertyId, status])
}

model Tenant {
  id               String   @id @default(cuid())
  fullName         String
  nic              String?  @unique   // National Identity Card
  passport         String?  @unique
  phone            String             // +94 7x xxx xxxx → SMS gateway
  email            String
  employer         String?
  incomeProofUrl   String?            // Cloudinary asset
  policeRegFormUrl String?            // scanned local police station form
  emergencyName    String?
  emergencyPhone   String?
  unit             Unit?
  leases           LeaseAgreement[]
  invoices         RentInvoice[]
  createdAt        DateTime @default(now())
}

model LeaseAgreement {
  id               String      @id @default(cuid())
  ref              String      @unique   // LKR-LEASE-2024-118
  tenant           Tenant      @relation(fields: [tenantId], references: [id])
  tenantId         String
  unit             Unit        @relation(fields: [unitId], references: [id])
  unitId           String
  start            DateTime
  end              DateTime
  termMonths       Int
  monthlyRent      Decimal     @db.Decimal(12, 2)
  currency         Currency    @default(LKR)
  // — Lease Act No. 11 of 2023 compliance —
  keyMoney         Decimal     @db.Decimal(12, 2)  // security deposit (3–6 months)
  stampDuty        Decimal     @db.Decimal(10, 2)  // 1% of total lease value
  stampDutyPaid    Boolean     @default(false)
  notarized        Boolean     @default(false)     // attested before Notary Public
  attestationNo    String?
  scannedLeaseUrl  String?     // Cloudinary — scanned attested deed
  status           LeaseStatus @default(ACTIVE)
  keyMoneyLedger   KeyMoneyEntry[]
  invoices         RentInvoice[]
  @@index([unitId, status])
  @@index([end]) // renewal scheduler sweep
}

// Double-entry escrow ledger for key money
model KeyMoneyEntry {
  id        String       @id @default(cuid())
  lease     LeaseAgreement @relation(fields: [leaseId], references: [id])
  leaseId   String
  date      DateTime
  kind      KeyMoneyKind
  amount    Decimal      @db.Decimal(12, 2)
  currency  Currency     @default(LKR)
  note      String
  ref       String       // voucher / adj reference
  @@index([leaseId, date])
}

model UtilityReading {
  id         String      @id @default(cuid())
  unit       Unit        @relation(fields: [unitId], references: [id])
  unitId     String
  kind       ReadingKind
  period     String      // "2026-01"
  prevValue  Decimal     @db.Decimal(10, 2)
  currValue  Decimal     @db.Decimal(10, 2)
  units      Decimal     @db.Decimal(10, 2)  // curr − prev
  billUrl    String?     // CEB / NWSDB bill scan
  capturedAt DateTime    @default(now())
  @@unique([unitId, kind, period])
}

model RentInvoice {
  id          String        @id @default(cuid())
  number      String        @unique   // LR-202601-1041
  lease       LeaseAgreement @relation(fields: [leaseId], references: [id])
  leaseId     String
  tenant      Tenant        @relation(fields: [tenantId], references: [id])
  tenantId    String
  unit        Unit          @relation(fields: [unitId], references: [id])
  unitId      String
  period      String
  items       InvoiceItem[]
  subtotalLkr Decimal       @db.Decimal(12, 2)
  lateFeeLkr  Decimal       @default(0) @db.Decimal(10, 2)
  totalLkr    Decimal       @db.Decimal(12, 2)
  fxSnapshot  Decimal?      @db.Decimal(10, 4) // CBSL rate if USD lease
  status      InvoiceStatus @default(DRAFT)
  issuedOn    DateTime?
  dueOn       DateTime
  payments    PaymentReceipt[]
  pdfUrl      String?       // Puppeteer-rendered invoice
  @@index([period, status])
}

model InvoiceItem {
  id        String      @id @default(cuid())
  invoice   RentInvoice @relation(fields: [invoiceId], references: [id])
  invoiceId String
  kind      String      // rent | electricity | water | maintenance | late_fee
  label     String
  detail    String?
  qty       Decimal?    @db.Decimal(10, 2)
  rate      Decimal?    @db.Decimal(10, 2)
  amountLkr Decimal     @db.Decimal(12, 2)
}

model PaymentReceipt {
  id        String      @id @default(cuid())
  receiptNo String      @unique
  invoice   RentInvoice @relation(fields: [invoiceId], references: [id])
  invoiceId String
  amountLkr Decimal     @db.Decimal(12, 2)
  method    PayMethod
  ref       String?     // CEFT / SLIPS slip reference
  slipUrl   String?     // uploaded payment slip (Cloudinary)
  paidOn    DateTime    @default(now())
  reconciled Boolean    @default(false)
  @@index([invoiceId])
}

model Vendor {
  id       String  @id @default(cuid())
  name     String
  trade    String
  phone    String
  nic      String?
  rating   Decimal @default(0) @db.Decimal(2, 1)
  verified Boolean @default(false)
  tickets  MaintenanceTicket[]
}

model MaintenanceTicket {
  id         String         @id @default(cuid())
  code       String         @unique   // MT-1042
  property   Property       @relation(fields: [propertyId], references: [id])
  propertyId String
  unit       Unit           @relation(fields: [unitId], references: [id])
  unitId     String
  vendor     Vendor?        @relation(fields: [vendorId], references: [id])
  vendorId   String?
  category   String
  title      String
  detail     String
  photos     String[]       // Cloudinary URLs
  priority   TicketPriority
  status     TicketStatus   @default(OPEN)
  estimateLkr Decimal?      @db.Decimal(10, 2)
  actualLkr   Decimal?      @db.Decimal(10, 2) // auto-deducted from owner payout
  slaHours   Int
  raisedAt   DateTime       @default(now())
  closedAt   DateTime?
  @@index([status, priority])
}

model SmsLog {
  id       String   @id @default(cuid())
  provider String   // dialog-bizcrm | mobitel
  msisdn   String
  kind     String   // reminder | receipt | notice
  body     String
  segments Int
  status   String   @default("QUEUED")
  sentAt   DateTime @default(now())
  @@index([msisdn, sentAt])
}`;

export interface Integration {
  id: string;
  name: string;
  role: string;
  detail: string;
  sample?: string;
}

export const INTEGRATIONS: Integration[] = [
  {
    id: "dialog",
    name: "Dialog BizCRM SMS",
    role: "Payment reminders · receipts · legal notices",
    detail: "Enterprise bulk-SMS over REST with sender-ID approval for 'LNKRENT'. Delivery reports post back to the /hooks/sms/dlr webhook; segments counted for Sinhala/Unicode bodies.",
    sample: `POST https://enterprise.dialog.lk/api/v1/sms
Authorization: Bearer $DIALOG_TOKEN

{
  "senderId": "LNKRENT",
  "msisdn": "94771234567",
  "message": "Ayubowan — rent due …",
  "priority": "high"
}`,
  },
  {
    id: "mobitel",
    name: "Mobitel Enterprise SMS",
    role: "Failover SMS channel",
    detail: "Secondary gateway for Dialog-off-net numbers. Same SmsLog row written with provider = 'mobitel'; router retries on 5xx with exponential backoff.",
    sample: `POST https://sms.mobitel.lk/api/v2/messages
{ "sender": "LNKRENT", "to": "94712345678", "text": "…" }`,
  },
  {
    id: "cbsl",
    name: "CBSL exchange rates",
    role: "USD lease → LKR ledger conversion",
    detail: "Daily indicative USD/LKR buying rate cached in Redis (TTL 24h). Invoices snapshot fxSnapshot at issue time; owner payouts revalue at payout date.",
    sample: `GET https://www.cbsl.gov.lk/rates/forward/…
→ { "currency": "USD", "buying": 324.85 }`,
  },
  {
    id: "cloudinary",
    name: "Cloudinary asset pipeline",
    role: "Lease deeds · NIC scans · payment slips · ticket photos",
    detail: "Signed uploads from the web and mobile capture flows; PDF renditions and watermarked previews generated via transformation presets.",
    sample: `cloudinary.v2.uploader.unsigned_upload(
  file, "lankarent_lease_preset", { folder: "leases/2026" }
)`,
  },
  {
    id: "pdf",
    name: "Puppeteer PDF service",
    role: "Invoices · receipts · statements · notices",
    detail: "Headless Chromium renders the same React invoice components to A4 PDF with print CSS; queued via BullMQ and stored on S3 with Cloudinary fallback.",
    sample: `await browser.newPage()
await page.setContent(invoiceHtml)
await page.pdf({ format: "A4", printBackground: true })`,
  },
  {
    id: "ceft",
    name: "CEFT / SLIPS reconciliation",
    role: "Bank transfer matching",
    detail: "Tenants upload SLIPS slips; CEFT reference numbers matched against the bank CSV import (account 8820-1452-9013) and auto-reconciled with ±LKR 1 tolerance.",
  },
];
