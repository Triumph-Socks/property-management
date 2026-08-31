import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Search, ChevronRight, FileWarning } from "lucide-react";
import { useStore } from "../store";
import { outstandingOf } from "../lib/calc";
import { daysOverdue, fmtDate, lkr, monthKey, monthLabel, shiftMonth } from "../lib/money";
import { Chip, Empty, statusTone } from "../components/ui";
import type { InvoiceStatus } from "../lib/types";

const FILTERS: ("all" | InvoiceStatus)[] = ["all", "sent", "paid", "partial", "overdue", "draft"];

export default function Invoices() {
  const { invoices, payments, tenants, units } = useStore();
  const go = useStore((s) => s.go);
  const navFilter = useStore((s) => s.nav.invoiceFilter);
  const navInvoice = useStore((s) => s.nav.invoiceId);

  const m0 = monthKey(new Date());
  const cycleDefault = new Date().getDate() > 5 ? m0 : shiftMonth(m0, -1);
  const [period, setPeriod] = useState(() => (navInvoice ? invoices.find((i) => i.id === navInvoice)?.period ?? cycleDefault : cycleDefault));
  const [filter, setFilter] = useState<"all" | InvoiceStatus>(navFilter);
  const [q, setQ] = useState("");

  const periods = [m0, shiftMonth(m0, -1), shiftMonth(m0, -2)];

  const effective = (i: (typeof invoices)[number]): InvoiceStatus => {
    if (i.status === "paid" || i.status === "draft") return i.status;
    if (outstandingOf(i, payments) <= 0) return "paid";
    if (daysOverdue(i.dueOn) > 0) return "overdue";
    return i.status;
  };

  const rows = useMemo(() => {
    return invoices
      .filter((i) => i.period === period)
      .map((i) => ({ i, eff: effective(i), out: outstandingOf(i, payments) }))
      .filter(({ i, eff }) => {
        const t = tenants.find((x) => x.id === i.tenantId);
        const u = units.find((x) => x.id === i.unitId);
        const s = q.trim().toLowerCase();
        const matchQ = !s || i.number.toLowerCase().includes(s) || (t?.name.toLowerCase().includes(s) ?? false) || (u?.label.toLowerCase().includes(s) ?? false);
        const matchF = filter === "all" || eff === filter;
        return matchQ && matchF;
      })
      .sort((a, b) => b.out - a.out);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoices, payments, tenants, units, period, filter, q]);

  const cycleRows = invoices.filter((i) => i.period === period);
  const billed = cycleRows.reduce((s, i) => s + i.total, 0);
  const collected = cycleRows.reduce((s, i) => s + Math.min(i.total, payments.filter((p) => p.invoiceId === i.id).reduce((x, p) => x + p.amount, 0)), 0);
  const overdueAmt = cycleRows.reduce((s, i) => {
    const out = outstandingOf(i, payments);
    return s + (daysOverdue(i.dueOn) > 0 ? out : 0);
  }, 0);

  const countFor = (f: "all" | InvoiceStatus) =>
    f === "all" ? cycleRows.length : cycleRows.filter((i) => effective(i) === f).length;

  return (
    <div className="space-y-4">
      {/* toolbar */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex rounded-lg border border-paper-300 overflow-hidden">
            {periods.map((p) => (
              <button key={p} onClick={() => setPeriod(p)}
                className={`px-3.5 h-9 text-[12.5px] font-semibold transition-colors cursor-pointer ${period === p ? "bg-ink-900 text-paper-50" : "bg-white text-ink-600 hover:bg-paper-100"}`}>
                {monthLabel(p)}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-[240px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Invoice no, tenant, unit…" className="input !pl-9" />
          </div>
          <div className="flex flex-wrap gap-1.5 ml-auto">
            {FILTERS.map((f) => (
              <button key={f} onClick={() => setFilter(f)}
                className={`chip !h-8 !px-3 border transition-colors cursor-pointer ${filter === f ? "bg-ink-900 text-paper-50 border-ink-900" : "bg-white text-ink-600 border-paper-300 hover:border-ink-400"}`}>
                {f === "all" ? "All" : f === "sent" ? "Sent" : f === "paid" ? "Paid" : f === "partial" ? "Partial" : f === "overdue" ? "Overdue" : "Draft"}
                <span className="font-mono opacity-60">{countFor(f)}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-x-8 gap-y-1 mt-3.5 pt-3.5 border-t border-paper-100">
          <span className="text-[12px] text-stone-500">Billed <span className="font-mono font-bold text-ink-900 tabular ml-1.5">{lkr(billed)}</span></span>
          <span className="text-[12px] text-stone-500">Collected <span className="font-mono font-bold text-pine-600 tabular ml-1.5">{lkr(collected)}</span></span>
          <span className="text-[12px] text-stone-500">Collection rate <span className="font-mono font-bold text-ink-900 tabular ml-1.5">{billed ? Math.round((collected / billed) * 100) : 0}%</span></span>
          <span className="text-[12px] text-stone-500">Overdue exposure <span className="font-mono font-bold text-brick-600 tabular ml-1.5">{lkr(overdueAmt)}</span></span>
          <span className="ml-auto text-[11px] font-mono text-stone-400 self-center">auto-billed on the 1st · due on the 5th · penalty Rs 500/day after grace</span>
        </div>
      </motion.div>

      {/* table */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead>
              <tr className="border-b border-paper-200 bg-paper-50">
                <th className="th">Invoice</th>
                <th className="th">Tenant · Unit</th>
                <th className="th text-right">Invoice total</th>
                <th className="th">Due</th>
                <th className="th">Status</th>
                <th className="th text-right">Outstanding</th>
                <th className="th w-10"></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr><td colSpan={7}><Empty text="No invoices in this slice" hint="Adjust the period or clear the status filter." /></td></tr>
              )}
              {rows.map(({ i, eff, out }) => {
                const t = tenants.find((x) => x.id === i.tenantId);
                const u = units.find((x) => x.id === i.unitId);
                const d = daysOverdue(i.dueOn);
                return (
                  <tr key={i.id} onClick={() => go("invoices", { invoiceId: i.id, invoiceFilter: filter })}
                    className="border-b border-paper-100 last:border-0 hover:bg-pine-100/30 transition-colors cursor-pointer group">
                    <td className="td">
                      <span className="font-mono font-semibold text-[12px] text-ink-900">{i.number.slice(-7)}</span>
                      {i.currency === "USD" && <span className="ml-1.5 chip bg-lagoon-100 text-lagoon-600 !text-[9.5px] !h-[18px]">USD lease</span>}
                    </td>
                    <td className="td">
                      <span className="block text-[13px] font-semibold text-ink-900">{t?.name}</span>
                      <span className="block font-mono text-[10.5px] text-stone-500">{u?.label} · {i.items.length} line items</span>
                    </td>
                    <td className="td text-right font-mono font-bold text-[13px] text-ink-900 tabular">{lkr(i.total)}</td>
                    <td className="td">
                      <span className="font-mono text-[11.5px] text-stone-600">{fmtDate(i.dueOn)}</span>
                      {eff !== "paid" && eff !== "draft" && d > 0 && (
                        <span className="flex items-center gap-1 text-[10.5px] font-mono text-brick-600 mt-0.5"><FileWarning size={10} /> {d}d late · penalty accruing</span>
                      )}
                    </td>
                    <td className="td">
                      <Chip className={statusTone(eff)}>{eff}</Chip>
                      {eff === "partial" && <span className="block font-mono text-[10px] text-stone-400 mt-0.5">{Math.round(((i.total - out) / i.total) * 100)}% recovered</span>}
                    </td>
                    <td className={`td text-right font-mono tabular font-semibold ${out > 0 ? "text-brick-600" : "text-stone-400"}`}>{out > 0 ? lkr(out) : "—"}</td>
                    <td className="td"><ChevronRight size={15} className="text-stone-300 group-hover:text-pine-600 group-hover:translate-x-0.5 transition-all" /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2.5 bg-paper-50 border-t border-paper-100 flex flex-wrap gap-x-5 gap-y-1 text-[10.5px] font-mono text-stone-400">
          <span>{rows.length} of {cycleRows.length} invoices shown</span>
          <span className="hidden sm:inline">CEB sub-meter + NWSDB readings snapshotted at billing</span>
          <span className="ml-auto">click a row for the tax invoice, receipts & SMS actions</span>
        </div>
      </motion.div>

    </div>
  );
}
