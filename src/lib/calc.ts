import type { Invoice, InvoiceItem, KeyMoneyEntry, Payment } from "./types";

/* ------------------------------------------------------------------ */
/* CEB domestic electricity — slab billing (rate applied to all units  */
/* once a slab is entered, plus a fixed monthly charge per slab).      */
/* Illustrative 2024/25 domestic slabs; swap for live CEB tariff feed. */
/* ------------------------------------------------------------------ */

export interface CebSlab {
  max: number;
  rate: number;
  fixed: number;
  label: string;
}

export const CEB_SLABS: CebSlab[] = [
  { max: 30, rate: 2.5, fixed: 90, label: "0 – 30" },
  { max: 60, rate: 4.8, fixed: 390, label: "31 – 60" },
  { max: 90, rate: 7.2, fixed: 690, label: "61 – 90" },
  { max: 120, rate: 9.5, fixed: 990, label: "91 – 120" },
  { max: 180, rate: 13.5, fixed: 1490, label: "121 – 180" },
  { max: Infinity, rate: 22.0, fixed: 1990, label: "181 +" },
];

export interface CebBreakdown {
  units: number;
  slab: CebSlab;
  energy: number;
  fixed: number;
  amount: number;
}

export function cebBill(units: number): CebBreakdown {
  const slab = CEB_SLABS.find((s) => units <= s.max) ?? CEB_SLABS[CEB_SLABS.length - 1];
  const energy = Math.round(units * slab.rate * 100) / 100;
  return { units, slab, energy, fixed: slab.fixed, amount: Math.round(energy + slab.fixed) };
}

/* ------------------------------------------------------------------ */
/* NWSDB water — marginal block tariff (each block billed at its own   */
/* rate) + fixed meter/service charge.                                 */
/* ------------------------------------------------------------------ */

export interface WaterBlock {
  max: number;
  rate: number;
  label: string;
}

export const NWSDB_BLOCKS: WaterBlock[] = [
  { max: 10, rate: 22, label: "0 – 10 m³" },
  { max: 25, rate: 40, label: "11 – 25 m³" },
  { max: 50, rate: 75, label: "26 – 50 m³" },
  { max: Infinity, rate: 110, label: "51+ m³" },
];

export const NWSDB_METER_RENT = 150;

export interface WaterLine {
  label: string;
  units: number;
  rate: number;
  amount: number;
}

export interface WaterBreakdown {
  m3: number;
  lines: WaterLine[];
  meterRent: number;
  amount: number;
}

export function nwsdbBill(m3: number): WaterBreakdown {
  let remaining = m3;
  let prevMax = 0;
  const lines: WaterLine[] = [];
  for (const block of NWSDB_BLOCKS) {
    if (remaining <= 0) break;
    const span = block.max === Infinity ? remaining : block.max - prevMax;
    const take = Math.min(remaining, span);
    lines.push({ label: block.label, units: take, rate: block.rate, amount: Math.round(take * block.rate) });
    remaining -= take;
    prevMax = block.max === Infinity ? prevMax : block.max;
  }
  const usage = lines.reduce((s, l) => s + l.amount, 0);
  return { m3, lines, meterRent: NWSDB_METER_RENT, amount: usage + NWSDB_METER_RENT };
}

/* ------------------------------------------------------------------ */
/* Late payment penalty — daily fixed penalty or percentage of rent,   */
/* applied after a grace window (as agreed in the attested lease).     */
/* ------------------------------------------------------------------ */

export type LatePolicy =
  | { mode: "daily"; perDay: number; graceDays: number }
  | { mode: "pct"; pct: number; graceDays: number };

export const STANDARD_LATE_POLICY: LatePolicy = { mode: "daily", perDay: 500, graceDays: 7 };

export function lateFee(amountDue: number, daysLate: number, policy: LatePolicy): number {
  const chargeable = Math.max(0, daysLate - policy.graceDays);
  if (chargeable === 0) return 0;
  if (policy.mode === "daily") return Math.round(chargeable * policy.perDay);
  return Math.round(amountDue * (policy.pct / 100));
}

/* ------------------------------------------------------------------ */
/* Key money (security deposit) — double-entry escrow ledger.          */
/* ------------------------------------------------------------------ */

export function keyMoneyBalance(entries: KeyMoneyEntry[]): number {
  return entries.reduce((bal, e) => {
    if (e.kind === "held" || e.kind === "top_up") return bal + e.amount;
    return bal - e.amount;
  }, 0);
}

/* Stamp duty: 1% of total lease value (monthly rent × term). */
export function stampDutyFor(monthlyRent: number, termMonths: number): number {
  return Math.round(monthlyRent * termMonths * 0.01);
}

/* ------------------------------------------------------------------ */
/* Invoice assembly                                                    */
/* ------------------------------------------------------------------ */

export interface InvoiceBuildArgs {
  rentLkr: number;
  rentCurrency: "LKR" | "USD";
  fx: number;
  elecUnits: number | null;
  waterM3: number | null;
  maintFeeLkr: number;
  daysLate: number;
  policy: LatePolicy;
}

export interface BuiltInvoice {
  items: InvoiceItem[];
  subtotal: number;
  lateFee: number;
  total: number;
}

export function buildInvoice(a: InvoiceBuildArgs): BuiltInvoice {
  const items: InvoiceItem[] = [];

  if (a.rentCurrency === "USD") {
    const lkr = Math.round(a.rentLkr * a.fx);
    items.push({
      kind: "rent",
      label: "Base monthly rent",
      detail: `USD ${a.rentLkr.toLocaleString()} × CBSL ${a.fx.toFixed(2)}`,
      qty: 1,
      rate: a.rentLkr,
      amount: lkr,
    });
  } else {
    items.push({ kind: "rent", label: "Base monthly rent", qty: 1, rate: a.rentLkr, amount: a.rentLkr });
  }

  if (a.elecUnits !== null) {
    const ceb = cebBill(a.elecUnits);
    items.push({
      kind: "electricity",
      label: "CEB electricity (sub-meter)",
      detail: `${a.elecUnits} units · slab ${ceb.slab.label} @ Rs ${ceb.slab.rate.toFixed(2)} + Rs ${ceb.fixed} fixed`,
      qty: a.elecUnits,
      rate: ceb.slab.rate,
      amount: ceb.amount,
    });
  }

  if (a.waterM3 !== null) {
    const w = nwsdbBill(a.waterM3);
    const detail = w.lines.map((l) => `${l.units}m³ @ Rs ${l.rate}`).join(" + ");
    items.push({
      kind: "water",
      label: "NWSDB water charges",
      detail: `${detail} + Rs ${w.meterRent} meter rent`,
      qty: a.waterM3,
      amount: w.amount,
    });
  }

  if (a.maintFeeLkr > 0) {
    items.push({
      kind: "maintenance",
      label: "Condominium maintenance & sinking fund",
      detail: "CMA-registered common area dues",
      amount: a.maintFeeLkr,
    });
  }

  const subtotal = items.reduce((s, i) => s + i.amount, 0);
  const fee = lateFee(subtotal, a.daysLate, a.policy);
  if (fee > 0) {
    const policy = a.policy;
    items.push({
      kind: "late_fee",
      label: "Late payment penalty",
      detail:
        policy.mode === "daily"
          ? `Rs ${policy.perDay}/day after ${policy.graceDays}-day grace (${Math.max(0, a.daysLate - policy.graceDays)} days)`
          : `${policy.pct}% of amount due`,
      amount: fee,
    });
  }

  return { items, subtotal, lateFee: fee, total: subtotal + fee };
}

/* ------------------------------------------------------------------ */
/* Ledger helpers                                                      */
/* ------------------------------------------------------------------ */

export function paidToDate(invoiceId: string, payments: Payment[]): number {
  return payments.filter((p) => p.invoiceId === invoiceId).reduce((s, p) => s + p.amount, 0);
}

export function outstandingOf(inv: Invoice, payments: Payment[]): number {
  return Math.max(0, inv.total - paidToDate(inv.id, payments));
}

export type AgingBucket = "current" | "1–30 days" | "31–60 days" | "61+ days";

export function agingBucket(days: number): AgingBucket {
  if (days <= 30) return "1–30 days";
  if (days <= 60) return "31–60 days";
  return "61+ days";
}

export const AGENT_BANK = {
  bank: "Commercial Bank of Ceylon PLC",
  branch: "Bambalapitiya",
  accountName: "LankaRent Trustees (Pvt) Ltd",
  accountNo: "8820-1452-9013",
  swift: "CCEYLKLX",
};
