import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Printer, MessageSquare, CheckCheck, X, Banknote, Send, Landmark } from "lucide-react";
import { useStore } from "../store";
import type { Invoice, PayMethod } from "../lib/types";
import { AGENT_BANK, outstandingOf } from "../lib/calc";
import { daysOverdue, fmtDate, fmtDateLong, lkr, monthLabel, usd } from "../lib/money";
import { Chip, Drawer, Modal, statusTone, tone } from "./ui";

/* ================= printable invoice paper ================= */

export function InvoicePaper({ invoiceId, forPrint = false }: { invoiceId: string; forPrint?: boolean }) {
  const { invoices, units, tenants, properties, landlords, payments, leases } = useStore();
  const inv = invoices.find((i) => i.id === invoiceId);
  if (!inv) return null;
  const unit = units.find((u) => u.id === inv.unitId)!;
  const tenant = tenants.find((t) => t.id === inv.tenantId)!;
  const property = properties.find((p) => p.id === unit.propertyId)!;
  const landlord = landlords.find((l) => l.id === property.landlordId)!;
  const lease = leases.find((l) => l.id === inv.leaseId)!;
  const paid = payments.filter((p) => p.invoiceId === inv.id).reduce((s, p) => s + p.amount, 0);

  return (
    <div className={`bg-white text-ink-900 ${forPrint ? "" : "rounded-lg border border-paper-200 shadow-sm"} p-6 sm:p-8 text-[12.5px] leading-relaxed`}>
      <div className="flex items-start justify-between gap-4 pb-5 border-b-2 border-ink-900">
        <div>
          <p className="font-display font-extrabold text-[17px] tracking-tight">LankaRent <span className="text-gold-600">OS</span></p>
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-stone-500">Managing agent · LankaRent Trustees (Pvt) Ltd</p>
          <p className="text-[11px] text-stone-600 mt-1">58/2 Park Road, Bambalapitiya, Colombo 04 · +94 11 234 8890 · accounts@lankarent.os</p>
        </div>
        <div className="text-right">
          <p className="font-display font-extrabold text-[20px] tracking-tight uppercase">Tax Invoice</p>
          <p className="font-mono text-[11px] text-stone-500">{inv.number}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-b border-paper-200">
        <div>
          <p className="eyebrow !text-[9.5px]">Bill to</p>
          <p className="font-semibold mt-0.5">{tenant.name}</p>
          <p className="font-mono text-[10.5px] text-stone-500">{tenant.nic ?? tenant.passport}</p>
        </div>
        <div>
          <p className="eyebrow !text-[9.5px]">Premises</p>
          <p className="font-semibold mt-0.5">{unit.label} · {property.name}</p>
          <p className="text-[11px] text-stone-600">{property.address}</p>
        </div>
        <div>
          <p className="eyebrow !text-[9.5px]">Period / due</p>
          <p className="font-semibold mt-0.5">{monthLabel(inv.period)}</p>
          <p className="text-[11px] text-stone-600">Due {fmtDate(inv.dueOn)}</p>
        </div>
        <div>
          <p className="eyebrow !text-[9.5px]">Lease ref</p>
          <p className="font-mono text-[11px] mt-0.5">{lease.ref}</p>
          <p className="text-[11px] text-stone-600">For landlord: {landlord.name}</p>
        </div>
      </div>

      <table className="w-full mt-4">
        <thead>
          <tr className="border-b border-ink-900">
            <th className="th !px-0 !py-1.5">Particulars</th>
            <th className="th !px-2 !py-1.5 text-right">Amount (LKR)</th>
          </tr>
        </thead>
        <tbody>
          {inv.items.map((it, i) => (
            <tr key={i} className="border-b border-paper-100 align-top">
              <td className="px-0 py-2.5">
                <p className="font-semibold">{it.label}</p>
                {it.detail && <p className="text-[11px] text-stone-500 font-mono">{it.detail}</p>}
              </td>
              <td className="px-2 py-2.5 text-right font-mono tabular whitespace-nowrap">{lkr(it.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex justify-end mt-3">
        <div className="w-full sm:w-[280px] space-y-1.5">
          <div className="flex justify-between text-[12px]"><span className="text-stone-500">Subtotal</span><span className="font-mono tabular">{lkr(inv.subtotal)}</span></div>
          {inv.lateFee > 0 && (
            <div className="flex justify-between text-[12px] text-brick-600"><span>Late payment penalty</span><span className="font-mono tabular">{lkr(inv.lateFee)}</span></div>
          )}
          <div className="flex justify-between items-baseline border-t-2 border-ink-900 pt-2 mt-2">
            <span className="font-display font-bold text-[13px]">TOTAL DUE</span>
            <span className="font-mono font-bold text-[16px] tabular">{lkr(inv.total)}</span>
          </div>
          {inv.currency === "USD" && (
            <p className="text-right font-mono text-[10.5px] text-stone-500">≈ {usd(inv.total / inv.fxSnapshot)} @ CBSL {inv.fxSnapshot.toFixed(2)}</p>
          )}
          {paid > 0 && (
            <div className="flex justify-between text-[12px] text-pine-600"><span>Paid to date</span><span className="font-mono tabular">− {lkr(paid)}</span></div>
          )}
        </div>
      </div>

      <div className="mt-6 grid sm:grid-cols-2 gap-4">
        <div className="rounded-lg border border-paper-200 p-3.5 bg-paper-50">
          <p className="eyebrow !text-[9.5px] mb-1.5 flex items-center gap-1.5"><Landmark size={11} /> Payment by bank transfer</p>
          <p className="text-[11.5px] leading-relaxed">
            {AGENT_BANK.bank} — {AGENT_BANK.branch}<br />
            A/C {AGENT_BANK.accountNo} · {AGENT_BANK.accountName}<br />
            SWIFT {AGENT_BANK.swift} · Quote invoice no. as reference
          </p>
        </div>
        <div className="rounded-lg border border-paper-200 p-3.5 bg-paper-50">
          <p className="eyebrow !text-[9.5px] mb-1.5">Terms</p>
          <p className="text-[11px] text-stone-600 leading-relaxed">
            Payable on or before the 5th. Late penalty Rs 500/day after a 7-day grace as per attested lease {lease.ref}. Utility charges computed from sub-meter readings (CEB slab tariff / NWSDB block tariff). Stamp duty on the lease has been {lease.stampDutyPaid ? "paid" : "flagged pending"}.
          </p>
        </div>
      </div>

      <p className="mt-5 pt-3 border-t border-paper-200 font-mono text-[9.5px] text-stone-400 text-center">
        Computer-generated invoice · LankaRent OS · {inv.status.toUpperCase()}
      </p>
    </div>
  );
}

/* ================= payment modal ================= */

function PaymentModal({ inv, open, onClose }: { inv: Invoice; open: boolean; onClose: () => void }) {
  const payments = useStore((s) => s.payments);
  const recordPayment = useStore((s) => s.recordPayment);
  const outstanding = outstandingOf(inv, payments);
  const [amount, setAmount] = useState(String(outstanding));
  const [method, setMethod] = useState<PayMethod>("bank_transfer");
  const [ref, setRef] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (open) {
      setAmount(String(outstanding));
      setMethod("bank_transfer");
      setRef("");
      setErr("");
    }
  }, [open, outstanding]);

  const submit = () => {
    const amt = Number(amount);
    if (!amt || amt <= 0) return setErr("Enter an amount greater than zero.");
    if (amt > outstanding) return setErr(`Amount exceeds the outstanding balance of ${lkr(outstanding)}.`);
    if ((method === "bank_transfer" || method === "slips") && ref.trim().length < 4)
      return setErr("A CEFT / SLIPS slip reference is required for bank reconciliation.");
    recordPayment(inv.id, amt, method, ref.trim());
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={`Record payment · ${inv.number}`}>
      <div className="space-y-4">
        <div className="rounded-lg bg-paper-100 border border-paper-200 px-4 py-3 flex items-center justify-between">
          <span className="text-[12.5px] text-stone-600">Outstanding balance</span>
          <span className="font-mono font-bold text-[15px] text-brick-600 tabular">{lkr(outstanding)}</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Amount (LKR)</label>
            <input className="input font-mono" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div>
            <label className="label">Method</label>
            <select className="input" value={method} onChange={(e) => setMethod(e.target.value as PayMethod)}>
              <option value="bank_transfer">Bank transfer (CEFT)</option>
              <option value="slips">SLIPS slip upload</option>
              <option value="cash">Cash at office</option>
              <option value="card">Card (online)</option>
            </select>
          </div>
        </div>
        {(method === "bank_transfer" || method === "slips") && (
          <div>
            <label className="label">{method === "slips" ? "SLIPS slip reference" : "CEFT transaction reference"}</label>
            <input className="input font-mono" placeholder={method === "slips" ? "e.g. SLIPS-2601-0142" : "e.g. CEFT-8821045"} value={ref} onChange={(e) => setRef(e.target.value)} />
          </div>
        )}
        {err && (
          <p className="rounded-lg bg-brick-100 border border-brick-200 text-brick-600 text-[12px] font-medium px-3 py-2">{err}</p>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={submit}><Banknote size={15} /> Record & issue receipt</button>
        </div>
        <p className="text-[11px] text-stone-500 leading-relaxed">
          A receipt PDF is generated instantly and an SMS confirmation is dispatched to the tenant via Dialog BizCRM. Bank references are matched against the nightly CEFT/SLIPS reconciliation.
        </p>
      </div>
    </Modal>
  );
}

/* ================= invoice drawer ================= */

export function InvoiceDrawer() {
  const invoiceId = useStore((s) => s.nav.invoiceId);
  const invoices = useStore((s) => s.invoices);
  const payments = useStore((s) => s.payments);
  const units = useStore((s) => s.units);
  const tenants = useStore((s) => s.tenants);
  const go = useStore((s) => s.go);
  const sendReminder = useStore((s) => s.sendReminder);
  const markSent = useStore((s) => s.markSent);
  const [payOpen, setPayOpen] = useState(false);
  const [printing, setPrinting] = useState(false);

  const inv = invoices.find((i) => i.id === invoiceId) ?? null;
  const close = () => go(useStore.getState().nav.view, { invoiceId: null });

  useEffect(() => {
    if (!printing) return;
    const t = setTimeout(() => window.print(), 120);
    const after = () => setPrinting(false);
    window.addEventListener("afterprint", after);
    return () => {
      clearTimeout(t);
      window.removeEventListener("afterprint", after);
    };
  }, [printing]);

  if (!inv) return null;
  const unit = units.find((u) => u.id === inv.unitId)!;
  const tenant = tenants.find((t) => t.id === inv.tenantId)!;
  const invPayments = payments.filter((p) => p.invoiceId === inv.id);
  const outstanding = outstandingOf(inv, payments);
  const overdue = inv.status !== "paid" && daysOverdue(inv.dueOn) > 0;

  return (
    <Drawer open={!!inv} onClose={close} width="max-w-[620px]">
      <div className="flex items-center gap-3 px-5 h-[60px] border-b border-paper-200 bg-white shrink-0">
        <div className="min-w-0">
          <p className="font-display font-bold text-[15px] text-ink-950 truncate">{inv.number}</p>
          <p className="font-mono text-[10.5px] text-stone-500">{tenant.name} · {unit.label} · {monthLabel(inv.period)}</p>
        </div>
        <Chip className={`${statusTone(inv.status)} ml-auto`}>{inv.status.toUpperCase()}</Chip>
        {overdue && <Chip className={tone.brick}>{daysOverdue(inv.dueOn)}d overdue</Chip>}
        <button onClick={close} className="btn btn-quiet h-8 w-8 !px-0 rounded-md"><X size={16} /></button>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        <InvoicePaper invoiceId={inv.id} />

        <div className="card p-4">
          <p className="eyebrow mb-3">Payments against this invoice</p>
          {invPayments.length === 0 ? (
            <p className="text-[12.5px] text-stone-500">No payments recorded yet — outstanding <span className="font-mono font-semibold text-brick-600">{lkr(outstanding)}</span>.</p>
          ) : (
            <ul className="divide-y divide-paper-100">
              {invPayments.map((p) => (
                <li key={p.id} className="py-2.5 flex items-center gap-3">
                  <span className="chip bg-pine-100 text-pine-700"><CheckCheck size={11} /> {p.receiptNo}</span>
                  <span className="text-[12px] text-stone-500">{fmtDateLong(p.paidOn)}</span>
                  <span className="text-[11px] font-mono text-stone-400 hidden sm:inline">{p.ref ?? p.method.replace("_", " ")}</span>
                  <span className="ml-auto font-mono font-semibold text-[13px] tabular">{lkr(p.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="border-t border-paper-200 bg-white px-5 py-3.5 flex flex-wrap gap-2 shrink-0">
        {inv.status === "draft" && (
          <button className="btn btn-gold" onClick={() => markSent(inv.id)}><Send size={15} /> Issue & notify tenant</button>
        )}
        {inv.status !== "paid" && inv.status !== "draft" && (
          <>
            <button className="btn btn-primary" onClick={() => setPayOpen(true)}><Banknote size={15} /> Record payment</button>
            <button className="btn btn-ghost" onClick={() => sendReminder(inv.id)}><MessageSquare size={15} /> SMS reminder</button>
          </>
        )}
        <button className="btn btn-ghost ml-auto" onClick={() => setPrinting(true)}><Printer size={15} /> Print / Save PDF</button>
      </div>

      <PaymentModal inv={inv} open={payOpen} onClose={() => setPayOpen(false)} />

      {printing &&
        createPortal(
          <div className="print-sheet">
            <InvoicePaper invoiceId={inv.id} forPrint />
          </div>,
          document.body,
        )}
    </Drawer>
  );
}
