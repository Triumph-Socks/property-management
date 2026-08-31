import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { Globe2, Printer, FileSpreadsheet, TrendingUp, Landmark, Copy, Check } from "lucide-react";
import { useStore } from "../store";
import { outstandingOf, agingBucket, paidToDate } from "../lib/calc";
import { daysOverdue, lkr, lkrCompact, monthKey, monthLabel, monthShort, shiftMonth } from "../lib/money";
import { Chip, Ring, tone, stagger, rise } from "../components/ui";
import type { Currency } from "../lib/types";

const MGMT_FEE = 0.1;

export default function Owners() {
  const { landlords, properties, units, invoices, payments, tickets, fx } = useStore();
  const logNotice = useStore((s) => s.logNotice);
  const toast = useStore((s) => s.toast);
  const [landlordId, setLandlordId] = useState("l1");
  const [cur, setCur] = useState<Currency>("USD");
  const [taxOpen, setTaxOpen] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [copied, setCopied] = useState(false);

  const landlord = landlords.find((l) => l.id === landlordId)!;
  const myProps = properties.filter((p) => p.landlordId === landlordId);
  const myUnits = units.filter((u) => myProps.some((p) => p.id === u.propertyId));
  const myInvoices = invoices.filter((i) => myUnits.some((u) => u.id === i.unitId));

  const show = (lkrAmt: number) => (cur === "USD" ? `$${(lkrAmt / fx).toLocaleString("en-US", { maximumFractionDigits: 0 })}` : lkr(lkrAmt));
  const showC = (lkrAmt: number) => (cur === "USD" ? `$${((lkrAmt / fx) / 1000).toFixed(1)}k` : lkrCompact(lkrAmt));

  const m0 = monthKey(new Date());
  const trail = Array.from({ length: 6 }, (_, i) => shiftMonth(m0, -(i + 1))); // last 6 closed cycles

  /* payout statement rows */
  const rows = useMemo(() => {
    const out: { month: string; property: string; gross: number; fee: number; maint: number; net: number }[] = [];
    for (const m of [shiftMonth(m0, -1), shiftMonth(m0, -2), shiftMonth(m0, -3)]) {
      for (const p of myProps) {
        const pUnits = myUnits.filter((u) => u.propertyId === p.id);
        const gross = myInvoices
          .filter((i) => i.period === m && pUnits.some((u) => u.id === i.unitId))
          .reduce((s, i) => s + Math.min(i.total, paidToDate(i.id, payments)), 0);
        const maint = tickets
          .filter((t) => t.status === "done" && t.actual != null && pUnits.some((u) => u.id === t.unitId) && monthKey(new Date(t.raisedOn)) === m)
          .reduce((s, t) => s + (t.actual ?? 0), 0);
        const fee = Math.round(gross * MGMT_FEE);
        out.push({ month: m, property: p.name, gross, fee, maint, net: gross - fee - maint });
      }
    }
    return out;
  }, [myProps, myUnits, myInvoices, payments, tickets, m0]);

  const gross6 = myInvoices.filter((i) => trail.includes(i.period)).reduce((s, i) => s + Math.min(i.total, paidToDate(i.id, payments)), 0);
  const maint6 = tickets.filter((t) => t.status === "done" && t.actual && myUnits.some((u) => u.id === t.unitId) && trail.includes(monthKey(new Date(t.raisedOn)))).reduce((s, t) => s + (t.actual ?? 0), 0);
  const fee6 = Math.round(gross6 * MGMT_FEE);
  const net6 = gross6 - fee6 - maint6;

  const occupied = myUnits.filter((u) => u.status === "occupied").length;
  const occPct = myUnits.length ? Math.round((occupied / myUnits.length) * 100) : 0;
  const rollLkr = myUnits.filter((u) => u.tenantId).reduce((s, u) => s + (u.rentCurrency === "USD" ? u.monthlyRent * fx : u.monthlyRent), 0);
  const value = myProps.reduce((s, p) => s + p.valueLkr, 0);
  const yieldPct = value ? ((rollLkr * 12) / value) * 100 : 0;

  /* aging */
  const buckets = { current: 0, "1–30 days": 0, "31–60 days": 0, "61+ days": 0 } as Record<string, number>;
  let openCount = 0;
  for (const i of myInvoices) {
    const out = outstandingOf(i, payments);
    if (out <= 0 || i.status === "draft") continue;
    openCount++;
    const d = daysOverdue(i.dueOn);
    buckets[d === 0 ? "current" : agingBucket(d)] += out;
  }
  const bucketMax = Math.max(1, ...Object.values(buckets));

  const taxLines = [
    `LANDLORD ANNUAL TAX SUMMARY — ${landlord.name.toUpperCase()}`,
    `Prepared by LankaRent Trustees (Pvt) Ltd · period: trailing 6 closed cycles`,
    ``,
    `Gross rental income received ....... ${lkr(gross6)}`,
    `Less: maintenance & repairs ........ (${lkr(maint6)})`,
    `Less: management fee @ 10% ......... (${lkr(fee6)})`,
    `----------------------------------------------`,
    `Net assessable rental income ....... ${lkr(net6)}`,
    ``,
    `Notes:`,
    `· WHT @ 10% applies where the tenant is a company / withholding agent.`,
    `· NRSL owner: payout remitted in ${landlord.payoutCurrency} at CBSL rate on value date.`,
    `· Municipal rates & CMA dues recharged to tenants where the lease provides.`,
    `· Key money held in escrow is not income until forfeited lawfully.`,
  ].join("\n");

  const copyTax = async () => {
    try {
      await navigator.clipboard.writeText(taxLines);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast("Clipboard unavailable in this browser", "warn");
    }
  };

  useEffect(() => {
    if (!printing) return;
    const t = setTimeout(() => window.print(), 120);
    const after = () => setPrinting(false);
    window.addEventListener("afterprint", after);
    return () => { clearTimeout(t); window.removeEventListener("afterprint", after); };
  }, [printing]);

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-4">
      {/* owner switcher */}
      <motion.div variants={rise} className="flex flex-wrap items-center gap-2">
        {landlords.map((l) => (
          <button key={l.id} onClick={() => setLandlordId(l.id)}
            className={`flex items-center gap-2.5 rounded-lg border px-3.5 h-12 transition-all cursor-pointer ${landlordId === l.id ? "bg-ink-900 border-ink-900 text-paper-50 shadow-lift" : "bg-white border-paper-300 text-ink-700 hover:border-ink-400"}`}>
            <span className={`h-7 w-7 rounded-full flex items-center justify-center font-display font-bold text-[11px] ${landlordId === l.id ? "bg-gold-400 text-ink-950" : "bg-paper-100 text-ink-600"}`}>
              {l.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
            </span>
            <span className="text-left leading-tight">
              <span className="block text-[12.5px] font-semibold">{l.name}</span>
              <span className={`block font-mono text-[9.5px] uppercase tracking-[0.1em] ${landlordId === l.id ? "text-paper-300" : "text-stone-400"}`}>
                {l.resident ? "Resident owner" : `NRSL · ${l.city}`}
              </span>
            </span>
          </button>
        ))}
        <div className="ml-auto flex rounded-lg border border-paper-300 overflow-hidden h-9">
          {(["LKR", "USD"] as Currency[]).map((c) => (
            <button key={c} onClick={() => setCur(c)}
              className={`px-4 text-[12.5px] font-mono font-semibold transition-colors cursor-pointer ${cur === c ? "bg-pine-600 text-paper-50" : "bg-white text-ink-600 hover:bg-paper-100"}`}>
              {c}
            </button>
          ))}
        </div>
      </motion.div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: "Gross collected · 6 cycles", v: showC(gross6), sub: `${myInvoices.filter((i) => i.status === "paid").length} receipts settled` },
          { label: "Management fee (10%)", v: showC(fee6), sub: "LankaRent Trustees" },
          { label: "Maintenance deducted", v: showC(maint6), sub: `${tickets.filter((t) => t.status === "done" && myUnits.some((u) => u.id === t.unitId)).length} closed work orders` },
          { label: "Net payout", v: showC(net6), sub: `remitted in ${cur} @ ${fx.toFixed(2)}`, accent: true },
          { label: "Gross yield on asset", v: `${yieldPct.toFixed(1)}%`, sub: `${lkrCompact(value)} asset value` },
        ].map((k, i) => (
          <motion.div key={k.label} variants={rise} className={`card p-4 ${k.accent ? "bg-ink-900 border-ink-800" : ""}`}>
            <p className={`eyebrow !text-[9px] ${k.accent ? "!text-paper-300" : ""}`}>{k.label}</p>
            <p className={`font-display font-extrabold text-[22px] tabular mt-1.5 leading-none ${k.accent ? "text-gold-400" : "text-ink-950"}`}>{k.v}</p>
            <p className={`text-[10.5px] mt-1.5 ${k.accent ? "text-paper-300" : "text-stone-500"}`}>{k.sub}</p>
            {i === 3 && <TrendingUp size={14} className="absolute top-3 right-3 text-gold-400/60" />}
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-12 gap-4">
        {/* payout statement */}
        <motion.div variants={rise} className="col-span-12 xl:col-span-8 card overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 px-5 pt-4 pb-3 border-b border-paper-100">
            <Landmark size={15} className="text-pine-600" />
            <h3 className="font-display font-bold text-[15px] text-ink-950">Owner payout statement</h3>
            <span className="font-mono text-[10.5px] text-stone-400 ml-1">last 3 closed cycles · {cur}</span>
            <div className="ml-auto flex gap-2">
              <button className="btn btn-ghost !h-8" onClick={() => setTaxOpen(true)}><FileSpreadsheet size={14} /> Tax summary</button>
              <button className="btn btn-primary !h-8" onClick={() => { setPrinting(true); logNotice(`Payout statement exported for ${landlord.name} (${cur})`); }}><Printer size={14} /> Print statement</button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px]">
              <thead><tr className="border-b border-paper-200 bg-paper-50">
                <th className="th">Cycle</th><th className="th">Property</th>
                <th className="th text-right">Gross</th><th className="th text-right">Fee 10%</th>
                <th className="th text-right">Maintenance</th><th className="th text-right">Net payout</th>
              </tr></thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className="border-b border-paper-100 last:border-0 hover:bg-paper-50 transition-colors">
                    <td className="td font-mono text-[11.5px] text-stone-600 whitespace-nowrap">{monthShort(r.month)}</td>
                    <td className="td text-[13px] font-semibold text-ink-900">{r.property}</td>
                    <td className="td text-right font-mono tabular text-[12.5px]">{r.gross ? show(r.gross) : "—"}</td>
                    <td className="td text-right font-mono tabular text-[12.5px] text-stone-500">{r.fee ? `(${show(r.fee)})` : "—"}</td>
                    <td className="td text-right font-mono tabular text-[12.5px] text-stone-500">{r.maint ? `(${show(r.maint)})` : "—"}</td>
                    <td className="td text-right font-mono tabular font-bold text-[13px] text-ink-950">{r.gross || r.maint ? show(r.net) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="px-5 py-3 bg-paper-50 border-t border-paper-100 text-[10.5px] font-mono text-stone-400">
            Net is remitted on the 10th via SWIFT to the owner's nominated account · {landlord.email} receives the PDF automatically.
          </p>
        </motion.div>

        {/* right column */}
        <div className="col-span-12 xl:col-span-4 space-y-4">
          <motion.div variants={rise} className="card p-5">
            <p className="eyebrow mb-2">Portfolio occupancy</p>
            <div className="flex items-center gap-5">
              <Ring pct={occPct} size={104} stroke={10} label={<span className="font-display font-extrabold text-[20px] text-ink-950 tabular">{occPct}%</span>} />
              <div className="space-y-1.5 text-[12px]">
                <p className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-pine-500" /> {occupied} occupied</p>
                <p className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-paper-300" /> {myUnits.length - occupied} vacant / notice</p>
                <p className="flex items-center gap-2 text-stone-500"><Globe2 size={12} /> {landlord.city}, {landlord.country}</p>
              </div>
            </div>
          </motion.div>

          <motion.div variants={rise} className="card p-5">
            <div className="flex items-center justify-between mb-3">
              <p className="eyebrow">Rent aging report</p>
              <Chip className={openCount ? tone.brick : tone.pine}>{openCount} open</Chip>
            </div>
            <div className="space-y-2.5">
              {Object.entries(buckets).map(([k, v]) => (
                <div key={k}>
                  <div className="flex justify-between text-[11.5px] mb-1">
                    <span className="text-stone-600">{k === "current" ? "Not yet due" : k}</span>
                    <span className="font-mono font-semibold text-ink-900 tabular">{v ? show(v) : "—"}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-paper-200 overflow-hidden">
                    <motion.div className={`h-full rounded-full ${k === "current" ? "bg-pine-500" : k === "1–30 days" ? "bg-gold-400" : "bg-brick-500"}`}
                      initial={{ width: 0 }} animate={{ width: `${(v / bucketMax) * 100}%` }} transition={{ duration: 0.7 }} />
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>

      {/* tax modal */}
      {taxOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink-950/50 backdrop-blur-[2px]" onClick={() => setTaxOpen(false)} />
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="relative w-full max-w-xl card shadow-deep overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-paper-200 bg-paper-50">
              <h3 className="font-display font-bold text-[15px] text-ink-900">Tax statement · {landlord.name}</h3>
              <button className="btn btn-ghost !h-8" onClick={copyTax}>{copied ? <Check size={14} className="text-pine-600" /> : <Copy size={14} />} {copied ? "Copied" : "Copy"}</button>
            </div>
            <pre className="p-5 font-mono text-[11.5px] leading-relaxed text-ink-800 overflow-x-auto whitespace-pre-wrap">{taxLines}</pre>
            <div className="px-5 py-3 border-t border-paper-100 flex justify-end">
              <button className="btn btn-primary !h-8" onClick={() => setTaxOpen(false)}>Done</button>
            </div>
          </motion.div>
        </div>
      )}

      {/* print sheet */}
      {printing &&
        createPortal(
          <div className="print-sheet">
            <div className="bg-white p-8 text-[12.5px]">
            <div className="flex justify-between items-start border-b-2 border-ink-900 pb-4">
              <div>
                <p className="font-display font-extrabold text-[17px]">LankaRent <span className="text-gold-600">OS</span> — Owner Payout Statement</p>
                <p className="text-[11px] text-stone-600">LankaRent Trustees (Pvt) Ltd · 58/2 Park Road, Bambalapitiya, Colombo 04</p>
              </div>
              <div className="text-right">
                <p className="font-semibold">{landlord.name}</p>
                <p className="text-[11px] text-stone-600">{landlord.city}, {landlord.country} · {landlord.email}</p>
                <p className="font-mono text-[11px]">Currency: {cur} @ {fx.toFixed(2)}</p>
              </div>
            </div>
            <table className="w-full mt-4">
              <thead><tr className="border-b border-ink-900">
                <th className="th !px-0">Cycle</th><th className="th">Property</th><th className="th text-right">Gross</th><th className="th text-right">Fee</th><th className="th text-right">Maintenance</th><th className="th text-right">Net</th>
              </tr></thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className="border-b border-paper-100">
                    <td className="td !px-0 font-mono text-[11px]">{monthLabel(r.month)}</td>
                    <td className="td">{r.property}</td>
                    <td className="td text-right font-mono">{show(r.gross)}</td>
                    <td className="td text-right font-mono">{r.fee ? `(${show(r.fee)})` : "—"}</td>
                    <td className="td text-right font-mono">{r.maint ? `(${show(r.maint)})` : "—"}</td>
                    <td className="td text-right font-mono font-bold">{show(r.net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-6 font-mono text-[10px] text-stone-500">Computer-generated statement · trailing 3 closed cycles · {new Date().toLocaleDateString()}</p>
            </div>
          </div>,
          document.body,
        )}
    </motion.div>
  );
}
