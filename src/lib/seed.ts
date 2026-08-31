import type {
  Activity, Invoice, KeyMoneyEntry, Landlord, Lease, MeterReading,
  Payment, Property, SmsEntry, Tenant, Ticket, Unit, Vendor,
} from "./types";
import { buildInvoice, stampDutyFor, STANDARD_LATE_POLICY } from "./calc";
import { daysFromNow, dueDateOf, monthKey, shiftMonth } from "./money";

export const CBSL_FX = 324.85;

export interface SeedData {
  landlords: Landlord[];
  properties: Property[];
  units: Unit[];
  tenants: Tenant[];
  leases: Lease[];
  kmEntries: KeyMoneyEntry[];
  readings: MeterReading[];
  invoices: Invoice[];
  payments: Payment[];
  tickets: Ticket[];
  vendors: Vendor[];
  sms: SmsEntry[];
  activity: Activity[];
  fx: number;
  fxHistory: number[];
}

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

export function buildSeed(): SeedData {
  const now = new Date();
  const m0 = monthKey(now);
  const m1 = shiftMonth(m0, -1);
  const m2 = shiftMonth(m0, -2);

  const landlords: Landlord[] = [
    { id: "l1", name: "Rohan de Alwis", entity: "de Alwis Family Trust", city: "Melbourne", country: "Australia", email: "rohan@dealwistrust.au", phone: "+61 412 880 213", payoutCurrency: "USD", resident: false },
    { id: "l2", name: "Priya Nadarajah", city: "Toronto", country: "Canada", email: "priya.n@gmail.com", phone: "+1 647 550 1182", payoutCurrency: "USD", resident: false },
    { id: "l3", name: "Chaminda & Niluka Bandara", city: "Dubai", country: "UAE", email: "cbandara@emirates.net", phone: "+971 50 662 4471", payoutCurrency: "USD", resident: false },
    { id: "l4", name: "H. W. Jayewardene", city: "Colombo", country: "Sri Lanka", email: "hwj@sltnet.lk", phone: "+94 77 340 2216", payoutCurrency: "LKR", resident: true },
  ];

  const properties: Property[] = [
    { id: "p1", name: "Sea Crest Residences", type: "apartment", address: "42/3 Marine Drive, Bambalapitiya, Colombo 04", city: "Colombo", landlordId: "l1", cmaRegistered: true, valueLkr: 380_000_000 },
    { id: "p2", name: "Lotus Grove House", type: "house", address: "17 Sangaraja Mawatha, Kandy", city: "Kandy", landlordId: "l2", valueLkr: 68_000_000 },
    { id: "p3", name: "Wellawatte Commercial Row", type: "commercial", address: "310 Galle Road, Wellawatte, Colombo 06", city: "Colombo", landlordId: "l3", valueLkr: 95_000_000 },
    { id: "p4", name: "Fern Annex", type: "annex", address: "8/2 Flower Road, Colombo 07", city: "Colombo", landlordId: "l4", valueLkr: 24_000_000 },
  ];

  const units: Unit[] = [
    { id: "u1", propertyId: "p1", label: "A-01", kind: "residential", bedrooms: 2, baths: 2, areaSqft: 1050, monthlyRent: 185_000, rentCurrency: "LKR", status: "occupied", tenantId: "t1", meterNo: "SC-SM-011", maintFeeLkr: 16_000 },
    { id: "u2", propertyId: "p1", label: "A-02", kind: "residential", bedrooms: 2, baths: 2, areaSqft: 1040, monthlyRent: 175_000, rentCurrency: "LKR", status: "occupied", tenantId: "t2", meterNo: "SC-SM-012", maintFeeLkr: 16_000 },
    { id: "u3", propertyId: "p1", label: "A-03", kind: "residential", bedrooms: 3, baths: 3, areaSqft: 1480, monthlyRent: 850, rentCurrency: "USD", status: "occupied", tenantId: "t3", meterNo: "SC-SM-013", maintFeeLkr: 16_000 },
    { id: "u4", propertyId: "p1", label: "A-04", kind: "residential", bedrooms: 1, baths: 1, areaSqft: 640, monthlyRent: 115_000, rentCurrency: "LKR", status: "occupied", tenantId: "t4", meterNo: "SC-SM-014", maintFeeLkr: 16_000 },
    { id: "u5", propertyId: "p1", label: "A-05", kind: "residential", bedrooms: 2, baths: 2, areaSqft: 1050, monthlyRent: 190_000, rentCurrency: "LKR", status: "vacant", meterNo: "SC-SM-015", maintFeeLkr: 16_000 },
    { id: "u6", propertyId: "p1", label: "A-06", kind: "residential", bedrooms: 3, baths: 2, areaSqft: 1310, monthlyRent: 240_000, rentCurrency: "LKR", status: "occupied", tenantId: "t5", meterNo: "SC-SM-016", maintFeeLkr: 16_000 },
    { id: "u7", propertyId: "p2", label: "Main House", kind: "residential", bedrooms: 4, baths: 3, areaSqft: 2100, monthlyRent: 145_000, rentCurrency: "LKR", status: "occupied", tenantId: "t6", meterNo: "KB-CEB-2291", maintFeeLkr: 0 },
    { id: "u8", propertyId: "p3", label: "Shop W-01", kind: "commercial", areaSqft: 480, monthlyRent: 90_000, rentCurrency: "LKR", status: "occupied", tenantId: "t7", meterNo: "WW-CM-101", maintFeeLkr: 4_000 },
    { id: "u9", propertyId: "p3", label: "Shop W-02", kind: "commercial", areaSqft: 420, monthlyRent: 85_000, rentCurrency: "LKR", status: "occupied", tenantId: "t8", meterNo: "WW-CM-102", maintFeeLkr: 4_000 },
    { id: "u10", propertyId: "p3", label: "Shop W-03", kind: "commercial", areaSqft: 500, monthlyRent: 95_000, rentCurrency: "LKR", status: "notice", meterNo: "WW-CM-103", maintFeeLkr: 4_000 },
    { id: "u11", propertyId: "p4", label: "Fern Annex", kind: "residential", bedrooms: 1, baths: 1, areaSqft: 560, monthlyRent: 75_000, rentCurrency: "LKR", status: "occupied", tenantId: "t9", meterNo: "C7-SM-204", maintFeeLkr: 0 },
  ];

  const tenants: Tenant[] = [
    { id: "t1", name: "Nimal Perera", nic: "198745623V", phone: "+94 77 234 8810", email: "nimal.perera@gmail.com", employer: "MAS Holdings — Accounts Manager", emergency: { name: "Sandya Perera (spouse)", phone: "+94 71 882 3341" }, policeRegistered: true, docs: 6, since: daysFromNow(-420) },
    { id: "t2", name: "Kumari & Sarath Jayasinghe", nic: "197955120V", phone: "+94 71 662 0945", email: "k.jayasinghe@yahoo.com", employer: "Retired — MOE / Dept. of Commerce", emergency: { name: "Lakshan Jayasinghe (son)", phone: "+94 76 445 1290" }, policeRegistered: true, docs: 5, since: daysFromNow(-760) },
    { id: "t3", name: "Arun Prasanna", passport: "N9823341 (India)", phone: "+94 70 918 2273", email: "arun.prasanna@outlook.com", employer: "Virtusa — Senior Consultant (expat)", emergency: { name: "Meera Prasanna (spouse)", phone: "+91 98400 55210" }, policeRegistered: true, docs: 8, since: daysFromNow(-300) },
    { id: "t4", name: "Dilini Wickramasinghe", nic: "200087345612", phone: "+94 76 509 3312", email: "dilini.w98@gmail.com", employer: "Brandix — Merchandiser", emergency: { name: "Priyantha Wickramasinghe (father)", phone: "+94 71 220 8743" }, policeRegistered: true, docs: 4, since: daysFromNow(-700) },
    { id: "t5", name: "Fazila & Mohamed Iqbal", nic: "197512987V", phone: "+94 77 831 6652", email: "miqbal@slt.lk", employer: "Iqbal Traders — Proprietor", emergency: { name: "Rifki Iqbal (son)", phone: "+94 76 903 4481" }, policeRegistered: true, docs: 7, since: daysFromNow(-540) },
    { id: "t6", name: "S. Rajanayagam", nic: "196822451V", phone: "+94 72 448 9034", email: "rajanayagam.s@gmail.com", employer: "Peradeniya University — Lecturer", emergency: { name: "Nithya Rajanayagam (spouse)", phone: "+94 71 336 2087" }, policeRegistered: false, docs: 3, since: daysFromNow(-610) },
    { id: "t7", name: "City Pharmacy (Pvt) Ltd", nic: "PV 118 442 093", phone: "+94 11 258 7720", email: "admin@citypharmacy.lk", employer: "Director — T. Gunasekera", emergency: { name: "T. Gunasekera", phone: "+94 77 240 6683" }, policeRegistered: true, docs: 9, since: daysFromNow(-820) },
    { id: "t8", name: "Ishara Fernando", nic: "199367412V", phone: "+94 76 208 4471", email: "glamourstudio@gmail.com", employer: "Glamour Studio — Owner", emergency: { name: "Roshan Fernando (brother)", phone: "+94 77 118 9032" }, policeRegistered: true, docs: 4, since: daysFromNow(-350) },
    { id: "t9", name: "Elena Da Silva", nic: "195833904V", phone: "+94 77 553 2180", email: "elena.dasilva@gmail.com", employer: "Retired — Bank of Ceylon", emergency: { name: "Neville Da Silva (son)", phone: "+94 71 664 0295" }, policeRegistered: true, docs: 4, since: daysFromNow(-460) },
  ];

  const leaseEnds: Record<string, number> = {
    t1: 320, t2: 430, t3: 245, t4: 38, t5: 360, t6: 275, t7: 400, t8: 205, t9: 300,
  };
  const leaseTerms: Record<string, number> = { t1: 24, t2: 36, t3: 12, t4: 24, t5: 36, t6: 24, t7: 60, t8: 24, t9: 24 };
  const unitOfTenant: Record<string, string> = { t1: "u1", t2: "u2", t3: "u3", t4: "u4", t5: "u6", t6: "u7", t7: "u8", t8: "u9", t9: "u11" };

  const leases: Lease[] = tenants.map((t, i) => {
    const unit = units.find((u) => u.id === unitOfTenant[t.id])!;
    const end = new Date(daysFromNow(leaseEnds[t.id]));
    const start = new Date(end);
    start.setMonth(start.getMonth() - leaseTerms[t.id]);
    const rent = unit.monthlyRent;
    const cur = unit.rentCurrency;
    return {
      id: `ls${i + 1}`,
      ref: `LKR-LEASE-2024-${String(118 + i * 7).padStart(3, "0")}`,
      tenantId: t.id,
      unitId: unit.id,
      start: start.toISOString(),
      end: end.toISOString(),
      termMonths: leaseTerms[t.id],
      monthlyRent: rent,
      currency: cur,
      keyMoney: rent * 6,
      stampDuty: stampDutyFor(rent, leaseTerms[t.id]),
      stampDutyPaid: t.id !== "t3",
      notarized: t.id !== "t8",
      notarizedOn: t.id !== "t8" ? start.toISOString() : undefined,
      attestationNo: t.id !== "t8" ? `CMB/N/2024/${8810 + i * 13}` : undefined,
      status: leaseEnds[t.id] <= 45 ? "expiring" : "active",
    };
  });

  const kmEntries: KeyMoneyEntry[] = leases.flatMap((ls) => {
    const entries: KeyMoneyEntry[] = [
      {
        id: `km-${ls.id}-hold`,
        leaseId: ls.id,
        date: ls.start,
        kind: "held",
        amount: ls.keyMoney,
        note: "Key money received — held in escrow (6 months' rent)",
        ref: `ESC-${ls.ref.slice(-3)}`,
      },
    ];
    if (ls.tenantId === "t5") {
      entries.push({
        id: `km-${ls.id}-ded`,
        leaseId: ls.id,
        date: daysFromNow(-95),
        kind: "deduction",
        amount: 18_000,
        note: "CEB arrears Aug '25 settled from deposit — tenant's written consent on file",
        ref: "ADJ-2214",
      });
    }
    return entries;
  });

  const elecBase: Record<string, number> = { u1: 118, u2: 96, u3: 205, u4: 74, u6: 165, u7: 132, u8: 145, u9: 88, u10: 52 };
  const waterBase: Record<string, number> = { u1: 22, u2: 18, u3: 34, u4: 12, u6: 27, u7: 41, u8: 5, u9: 4, u10: 9 };
  const wave = (i: number, p: number) => Math.round(14 * Math.sin(i * 2.7 + p * 1.3) + 8 * Math.cos(p * 2.1 + i));

  const readings: MeterReading[] = [];
  [m1, m0].forEach((period, pi) => {
    units.forEach((u, i) => {
      if (u.status === "vacant") return;
      const e = Math.max(20, elecBase[u.id] + wave(i, pi + 3));
      const w = Math.max(2, waterBase[u.id] + Math.round(wave(i, pi + 5) / 2));
      readings.push(
        { id: `rd-e-${u.id}-${period}`, unitId: u.id, kind: "electricity", period, prev: 0, curr: e, units: e, capturedOn: dueDateOf(period) },
        { id: `rd-w-${u.id}-${period}`, unitId: u.id, kind: "water", period, prev: 0, curr: w, units: w, capturedOn: dueDateOf(period) },
      );
    });
  });

  /* ---------------- Invoices: m-5 … m0 ---------------- */

  const occupied = units.filter((u) => u.tenantId);
  const invoices: Invoice[] = [];
  const payments: Payment[] = [];
  let seq = 1041;
  let paySeq = 5214;
  const methods: Payment["method"][] = ["bank_transfer", "bank_transfer", "slips", "cash", "bank_transfer", "card"];

  const makeInvoice = (unit: Unit, period: string, status: Invoice["status"], idx: number) => {
    const tenant = tenants.find((t) => t.id === unit.tenantId)!;
    const lease = leases.find((l) => l.id === `ls${tenants.indexOf(tenant) + 1}`)!;
    const due = dueDateOf(period);
    const rd = (k: "electricity" | "water") =>
      readings.find((r) => r.unitId === unit.id && r.period === period && r.kind === k)?.units ?? null;
    const daysLate = status === "overdue" ? Math.max(8, Math.floor((Date.now() - new Date(due).getTime()) / 86_400_000)) : 0;
    const built = buildInvoice({
      rentLkr: unit.monthlyRent,
      rentCurrency: unit.rentCurrency,
      fx: CBSL_FX,
      elecUnits: rd("electricity"),
      waterM3: rd("water"),
      maintFeeLkr: unit.maintFeeLkr,
      daysLate,
      policy: STANDARD_LATE_POLICY,
    });
    const inv: Invoice = {
      id: `inv-${unit.id}-${period}`,
      number: `LR-${period.replace("-", "")}-${seq++}`,
      unitId: unit.id,
      tenantId: tenant.id,
      leaseId: lease.id,
      period,
      issuedOn: period + "-01",
      dueOn: due,
      currency: unit.rentCurrency,
      fxSnapshot: CBSL_FX,
      ...built,
      status,
    };
    invoices.push(inv);

    const paidOn = (extra: number) => {
      const d = new Date(due);
      d.setDate(d.getDate() + extra);
      if (d.getTime() > Date.now()) return new Date(Date.now() - (extra + 2) * 3_600_000).toISOString();
      return d.toISOString();
    };
    if (status === "paid") {
      payments.push({
        id: `pay-${inv.id}`, receiptNo: `RCP-${paySeq++}`, invoiceId: inv.id,
        amount: inv.total, method: methods[idx % methods.length],
        ref: methods[idx % methods.length] === "cash" ? undefined : `CEFT-${8231000 + idx * 731 + seq * 17}`,
        paidOn: paidOn(1 + (idx % 4)),
      });
    } else if (status === "partial") {
      payments.push({
        id: `pay-${inv.id}`, receiptNo: `RCP-${paySeq++}`, invoiceId: inv.id,
        amount: Math.round(inv.total * 0.6), method: "bank_transfer",
        ref: `CEFT-${8231900 + idx * 97}`, paidOn: paidOn(6),
      });
    }
  };

  /* Statuses adapt to "today" so the demo ledger always tells a coherent story:
     after the 5th, the current cycle is mostly collected with a few stragglers;
     before the 5th, the current cycle is freshly issued and last month carries the arrears. */
  const cycleIsM0 = now.getDate() > 5;
  const stragglers: Record<string, Invoice["status"]> = { u3: "overdue", u6: "partial", u9: "overdue" };

  [m2, shiftMonth(m0, -3), shiftMonth(m0, -4), shiftMonth(m0, -5)].forEach((period) => {
    occupied.forEach((u, i) => {
      const st: Invoice["status"] = period === m2 && u.id === "u7" ? "overdue" : "paid";
      makeInvoice(u, period, st, i);
    });
  });
  occupied.forEach((u, i) => makeInvoice(u, m1, cycleIsM0 ? "paid" : (stragglers[u.id] ?? "paid"), i));
  occupied.forEach((u, i) => makeInvoice(u, m0, cycleIsM0 ? (stragglers[u.id] ?? "paid") : (u.id === "u9" ? "draft" : "sent"), i));

  /* ---------------- Maintenance ---------------- */

  const vendors: Vendor[] = [
    { id: "v1", name: "Sunil Electrical Works", trade: "Electrician · CEB-licensed", phone: "+94 77 412 6608", rating: 4.8, jobs: 41, verified: true },
    { id: "v2", name: "M. Karunaratne & Sons", trade: "Masonry & waterproofing", phone: "+94 71 903 2245", rating: 4.6, jobs: 27, verified: true },
    { id: "v3", name: "AquaFix Plumbing", trade: "Plumbing & water pumps", phone: "+94 76 224 8091", rating: 4.9, jobs: 63, verified: true },
    { id: "v4", name: "CoolCare Lanka", trade: "A/C service & repair", phone: "+94 70 118 7743", rating: 4.4, jobs: 19, verified: false },
    { id: "v5", name: "Ceylon Roofing Solutions", trade: "Roofing & gutters", phone: "+94 72 660 4137", rating: 4.7, jobs: 22, verified: true },
  ];

  const tickets: Ticket[] = [
    { id: "tk1", code: "MT-1042", unitId: "u2", category: "Roof leak", title: "Ceiling seepage in master bedroom after NE monsoon rains", detail: "Watermark spreading near the window lintel; tenant moved the bed. Needs torch-on membrane patch and repaint.", priority: "high", status: "assigned", vendorId: "v2", estimate: 45_000, raisedOn: hoursAgo(70), photos: 3, slaHours: 24 },
    { id: "tk2", code: "MT-1041", unitId: "u4", category: "Power trip", title: "ELCB tripping 3–4 times a day, worse during rain", detail: "Tenant reports kitchen circuit most affected. Suspect moisture in the junction box above the sink.", priority: "medium", status: "open", raisedOn: hoursAgo(26), photos: 1, slaHours: 72 },
    { id: "tk3", code: "MT-1038", unitId: "u8", category: "Water pump", title: "Booster pump failure — no water to washroom since morning", detail: "Pharmacy washroom unusable during trading hours. Pump hums but does not prime; likely capacitor or impeller.", priority: "critical", status: "in_progress", vendorId: "v3", estimate: 28_500, raisedOn: hoursAgo(9), photos: 2, slaHours: 4 },
    { id: "tk4", code: "MT-1036", unitId: "u6", category: "A/C service", title: "Bedroom A/C weak cooling, indoor unit icing up", detail: "Filter cleaning + gas top-up requested. Access OK after 5pm on weekdays.", priority: "low", status: "open", raisedOn: hoursAgo(140), photos: 0, slaHours: 168 },
    { id: "tk5", code: "MT-1033", unitId: "u7", category: "Gutters", title: "Front gutter overflow onto driveway during heavy rain", detail: "Leaf guards fitted and downpipe realigned. Debris cleared from valley gutter.", priority: "medium", status: "done", vendorId: "v5", estimate: 21_000, actual: 18_500, raisedOn: hoursAgo(290), photos: 2, slaHours: 72 },
    { id: "tk6", code: "MT-1030", unitId: "u1", category: "Plumbing", title: "Bathroom mixer tap dripping constantly", detail: "Cartridge replaced with Grohe spare from stock.", priority: "low", status: "done", vendorId: "v3", estimate: 7_000, actual: 6_200, raisedOn: hoursAgo(360), photos: 1, slaHours: 168 },
  ];

  /* ---------------- Comms & activity ---------------- */

  const sms: SmsEntry[] = [
    { id: "sm1", at: hoursAgo(3), channel: "Dialog BizCRM", kind: "reminder", to: "Ishara Fernando", msisdn: "94762084471", body: "Ayubowan Ishara, rent + utilities of Rs 103,450 for Shop W-02 is 12 days overdue. Kindly settle via Commercial Bank 8820-1452-9013. — LankaRent OS", segments: 2 },
    { id: "sm2", at: hoursAgo(7), channel: "Mobitel SMS", kind: "receipt", to: "Nimal Perera", msisdn: "94772348810", body: "Receipt RCP-5241 — Rs 224,300 received for A-01 (rent + CEB + NWSDB + maintenance). Thank you. — LankaRent OS", segments: 1 },
    { id: "sm3", at: hoursAgo(26), channel: "Dialog BizCRM", kind: "reminder", to: "Arun Prasanna", msisdn: "94709182273", body: "Dear Arun, your A-03 invoice (USD lease, LKR equivalent Rs 301,180) was due on the 5th. Pay via CEFT/SLIPS to avoid the daily penalty. — LankaRent OS", segments: 2 },
    { id: "sm4", at: hoursAgo(50), channel: "Dialog BizCRM", kind: "notice", to: "Dilini Wickramasinghe", msisdn: "94765093312", body: "Notice: your lease for A-04 ends in 38 days. Our officer will contact you regarding renewal under the Lease Act No. 11 of 2023. — LankaRent OS", segments: 2 },
    { id: "sm5", at: hoursAgo(75), channel: "Mobitel SMS", kind: "receipt", to: "City Pharmacy (Pvt) Ltd", msisdn: "94112587720", body: "Receipt RCP-5238 — Rs 132,480 received for Shop W-01. Paid via SLIPS slip #2412-0091. — LankaRent OS", segments: 1 },
  ];

  const activity: Activity[] = [
    { id: "ac1", at: hoursAgo(2), icon: "ticket", text: "MT-1038 (water pump, W-01) moved to In progress — AquaFix on site" },
    { id: "ac2", at: hoursAgo(3), icon: "sms", text: "Overdue reminder sent to Ishara Fernando via Dialog BizCRM" },
    { id: "ac3", at: hoursAgo(7), icon: "payment", text: "RCP-5241 · Rs 224,300 bank transfer reconciled for A-01" },
    { id: "ac4", at: hoursAgo(26), icon: "sms", text: "Overdue reminder sent to Arun Prasanna (USD lease A-03)" },
    { id: "ac5", at: hoursAgo(30), icon: "lease", text: "Renewal window opened — A-04 lease ends in 38 days" },
    { id: "ac6", at: hoursAgo(52), icon: "notice", text: "30-day handover notice drafted for Shop W-03 vacancy" },
    { id: "ac7", at: hoursAgo(76), icon: "payment", text: "RCP-5238 · SLIPS slip verified for Shop W-01" },
  ];

  const fxHistory = Array.from({ length: 16 }, (_, i) =>
    Math.round((CBSL_FX + 2.4 * Math.sin(i / 2.1) + 1.1 * Math.cos(i * 1.7)) * 100) / 100,
  );

  return {
    landlords, properties, units, tenants, leases, kmEntries, readings,
    invoices, payments, tickets, vendors, sms, activity,
    fx: CBSL_FX, fxHistory,
  };
}
