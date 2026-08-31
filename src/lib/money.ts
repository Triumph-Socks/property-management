import type { Currency } from "./types";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTHS_S = MONTHS.map((m) => m.slice(0, 3));

export function lkr(n: number, cents = false): string {
  const v = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  }).format(Math.round(n * 100) / 100);
  return `Rs ${v}`;
}

export function lkrCompact(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `Rs ${(n / 1_000_000).toFixed(2)}M`;
  if (Math.abs(n) >= 1_000) return `Rs ${(n / 1_000).toFixed(0)}k`;
  return lkr(n);
}

export function usd(n: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(n);
}

export function inCurrency(amountLkr: number, currency: Currency, fx: number): string {
  return currency === "USD" ? usd(amountLkr / fx) : lkr(amountLkr);
}

export function todayISO(): string {
  return new Date().toISOString();
}

export function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function shiftMonth(key: string, delta: number): string {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return monthKey(d);
}

export function monthLabel(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

export function monthShort(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return `${MONTHS_S[m - 1]} '${String(y).slice(2)}`;
}

export function daysInMonth(key: string): number {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}

export function isoFromDate(d: Date): string {
  return d.toISOString();
}

export function daysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

export function dueDateOf(period: string): string {
  const [y, m] = period.split("-").map(Number);
  return new Date(y, m - 1, 5, 9, 0, 0).toISOString();
}

export function fmtDate(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, "0")} ${MONTHS_S[d.getMonth()]} ${d.getFullYear()}`;
}

export function fmtDateLong(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function daysBetween(aISO: string, bISO: string): number {
  const ms = new Date(bISO).getTime() - new Date(aISO).getTime();
  return Math.floor(ms / 86_400_000);
}

export function daysOverdue(dueOn: string): number {
  return Math.max(0, daysBetween(dueOn, new Date().toISOString()));
}

export function daysUntil(iso: string): number {
  return daysBetween(new Date().toISOString(), iso);
}

export function timeAgo(iso: string): string {
  const mins = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return days === 1 ? "yesterday" : `${days}d ago`;
}

export function clockTime(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function maskNic(nic?: string): string {
  if (!nic) return "—";
  return nic.length > 5 ? `${nic.slice(0, 4)}••••${nic.slice(-2)}` : nic;
}

export function toMsisdn(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.startsWith("0") ? `94${digits.slice(1)}` : digits;
}
