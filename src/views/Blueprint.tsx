import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Database, Calculator, Plug, Copy, Check, Zap, Droplets } from "lucide-react";
import { PRISMA_SCHEMA, INTEGRATIONS } from "../lib/prismaSchema";
import { CEB_SLABS, NWSDB_BLOCKS, NWSDB_METER_RENT, cebBill, nwsdbBill, lateFee, stampDutyFor, STANDARD_LATE_POLICY, type LatePolicy } from "../lib/calc";
import { lkr } from "../lib/money";
import { Chip, tone, stagger, rise } from "../components/ui";
import { gatewayPayload, makeSmsEntry, reminderBody } from "../lib/sms";
import { useStore } from "../store";

type Tab = "schema" | "calc" | "integrations";

export default function Blueprint() {
  const [tab, setTab] = useState<Tab>("schema");
  const [copied, setCopied] = useState(false);
  const toast = useStoreToast();

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast("Clipboard unavailable in this browser", "warn");
    }
  };

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-4">
      <motion.div variants={rise} className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: "schema", label: "Prisma schema", icon: <Database size={14} /> },
            { id: "calc", label: "Calculation engine", icon: <Calculator size={14} /> },
            { id: "integrations", label: "Integrations", icon: <Plug size={14} /> },
          ] as { id: Tab; label: string; icon: React.ReactNode }[]
        ).map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`chip !h-9 !px-4 !text-[12px] border transition-colors cursor-pointer ${tab === t.id ? "bg-ink-900 text-paper-50 border-ink-900" : "bg-white text-ink-600 border-paper-300 hover:border-ink-400"}`}>
            {t.icon} {t.label}
          </button>
        ))}
        <span className="ml-auto font-mono text-[10.5px] text-stone-400 hidden sm:block">what ships to production · the live app above runs the same logic client-side</span>
      </motion.div>

      {tab === "schema" && (
        <motion.div variants={rise} className="card overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-3 border-b border-paper-200 bg-paper-50">
            <span className="font-mono text-[12px] font-semibold text-ink-900">prisma/schema.prisma</span>
            <Chip className={tone.lagoon}>PostgreSQL 16</Chip>
            <Chip className={tone.pine}>13 models · 8 enums</Chip>
            <button className="btn btn-ghost !h-8 ml-auto" onClick={() => copy(PRISMA_SCHEMA)}>
              {copied ? <Check size={13} className="text-pine-600" /> : <Copy size={13} />} Copy schema
            </button>
          </div>
          <pre className="overflow-x-auto p-5 bg-ink-950 text-[11.5px] leading-[1.7] max-h-[620px] overflow-y-auto">
            {PRISMA_SCHEMA.split("\n").map((line, i) => (
              <span key={i} className="block">
                <span className="inline-block w-8 text-right pr-3 text-[#3f5a4c] select-none">{i + 1}</span>
                <span className={/^(model|enum|generator|datasource)\s/.test(line) ? "text-gold-300 font-semibold" : /@/.test(line) ? "text-[#c9d8cf]" : line.trim().startsWith("//") ? "text-[#5c7a6a]" : "text-[#e6ece7]"}>
                  {line || " "}
                </span>
              </span>
            ))}
          </pre>
        </motion.div>
      )}

      {tab === "calc" && <CalcLab />}

      {tab === "integrations" && (
        <div className="grid md:grid-cols-2 gap-4">
          {INTEGRATIONS.map((it, i) => (
            <motion.article key={it.id} variants={rise} initial="hidden" animate="show" transition={{ delay: i * 0.04 }} className="card p-5">
              <div className="flex items-center gap-2">
                <span className="h-8 w-8 rounded-lg bg-ink-900 text-gold-400 flex items-center justify-center"><Plug size={14} /></span>
                <h3 className="font-display font-bold text-[14.5px] text-ink-950">{it.name}</h3>
              </div>
              <p className="eyebrow !text-[9px] mt-2.5">{it.role}</p>
              <p className="text-[12.5px] text-stone-600 leading-relaxed mt-1.5">{it.detail}</p>
              {it.sample && (
                <pre className="mt-3 rounded-lg bg-ink-950 text-[10.5px] leading-relaxed text-[#cfe0d4] p-3.5 overflow-x-auto">{it.sample}</pre>
              )}
            </motion.article>
          ))}
        </div>
      )}
    </motion.div>
  );
}

function useStoreToast() {
  return useStore((s) => s.toast);
}

/* ---------------- interactive calculation lab ---------------- */

function CalcLab() {
  const [units, setUnits] = useState(128);
  const [water, setWater] = useState(24);
  const [rent, setRent] = useState(175000);
  const [daysLate, setDaysLate] = useState(12);
  const [mode, setMode] = useState<"daily" | "pct">("daily");
  const [term, setTerm] = useState(24);
  const [showSms, setShowSms] = useState(false);

  const policy: LatePolicy = mode === "daily" ? STANDARD_LATE_POLICY : { mode: "pct", pct: 2, graceDays: 7 };
  const ceb = cebBill(units);
  const w = nwsdbBill(water);
  const fee = lateFee(rent + ceb.amount + w.amount, daysLate, policy);
  const total = rent + ceb.amount + w.amount + fee;
  const duty = stampDutyFor(rent, term);

  const smsEntry = useMemo(
    () => makeSmsEntry({ channel: "Dialog BizCRM", kind: "reminder", to: "Kumari Jayasinghe", phone: "+94 71 662 0945", body: reminderBody("Kumari Jayasinghe", "A-02", total, new Date(Date.now() - 86_400_000 * 6).toISOString()) }),
    [total],
  );

  return (
    <div className="grid grid-cols-12 gap-4">
      <motion.div variants={rise} initial="hidden" animate="show" className="col-span-12 lg:col-span-4 card p-5 space-y-5">
        <h3 className="font-display font-bold text-[15px] text-ink-950">Live inputs</h3>
        {(
          [
            { label: "CEB sub-meter units", value: units, set: setUnits, min: 0, max: 350, suffix: "units", icon: <Zap size={12} /> },
            { label: "NWSDB water", value: water, set: setWater, min: 0, max: 80, suffix: "m³", icon: <Droplets size={12} /> },
            { label: "Base monthly rent", value: rent, set: setRent, min: 0, max: 500000, suffix: "LKR", icon: null },
            { label: "Days late", value: daysLate, set: setDaysLate, min: 0, max: 90, suffix: "days", icon: null },
          ] as const
        ).map((f) => (
          <div key={f.label}>
            <label className="label flex items-center gap-1.5">{f.icon}{f.label}
              <span className="ml-auto font-mono normal-case tracking-normal text-ink-900 text-[12px] font-bold tabular">{f.value.toLocaleString()} {f.suffix}</span>
            </label>
            <input type="range" min={f.min} max={f.max} value={f.value} onChange={(e) => f.set(Number(e.target.value))}
              className="w-full accent-[#1e5b41] cursor-pointer" />
          </div>
        ))}
        <div>
          <label className="label">Late penalty policy (lease clause)</label>
          <div className="flex gap-1.5">
            <button onClick={() => setMode("daily")} className={`chip !h-8 !px-3 border cursor-pointer ${mode === "daily" ? "bg-ink-900 text-paper-50 border-ink-900" : "bg-white text-ink-600 border-paper-300"}`}>Rs 500/day · 7d grace</button>
            <button onClick={() => setMode("pct")} className={`chip !h-8 !px-3 border cursor-pointer ${mode === "pct" ? "bg-ink-900 text-paper-50 border-ink-900" : "bg-white text-ink-600 border-paper-300"}`}>2% of amount due</button>
          </div>
        </div>
        <div>
          <label className="label">Lease term for stamp duty <span className="ml-auto font-mono normal-case tracking-normal text-ink-900 text-[12px] font-bold">{term} months</span></label>
          <input type="range" min={6} max={60} value={term} onChange={(e) => setTerm(Number(e.target.value))} className="w-full accent-[#e39e2e] cursor-pointer" />
        </div>
      </motion.div>

      <motion.div variants={rise} initial="hidden" animate="show" transition={{ delay: 0.05 }} className="col-span-12 lg:col-span-8 space-y-4">
        <div className="grid md:grid-cols-2 gap-4">
          {/* CEB slab table */}
          <div className="card overflow-hidden">
            <div className="px-4 py-2.5 bg-paper-50 border-b border-paper-100 flex items-center justify-between">
              <p className="eyebrow !text-[9.5px]">CEB slab billing</p>
              <Chip className={ceb.units <= 90 ? tone.pine : ceb.units <= 180 ? tone.gold : tone.brick}>slab {ceb.slab.label}</Chip>
            </div>
            <table className="w-full">
              <thead><tr className="border-b border-paper-100"><th className="th">Slab (units)</th><th className="th text-right">Rate</th><th className="th text-right">Fixed</th></tr></thead>
              <tbody>
                {CEB_SLABS.map((s) => (
                  <tr key={s.label} className={`border-b border-paper-50 ${s.label === ceb.slab.label ? "bg-pine-100/50" : ""}`}>
                    <td className="td font-mono text-[11.5px]">{s.label}{s.label === ceb.slab.label && <span className="ml-2 chip bg-pine-600 text-paper-50 !text-[9px] !h-[16px]">applied to all {ceb.units}u</span>}</td>
                    <td className="td text-right font-mono text-[11.5px]">Rs {s.rate.toFixed(2)}</td>
                    <td className="td text-right font-mono text-[11.5px]">Rs {s.fixed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="px-4 py-2.5 bg-paper-50 font-mono text-[11.5px] text-ink-900 font-semibold flex justify-between">
              <span>{units} × Rs {ceb.slab.rate.toFixed(2)} + Rs {ceb.fixed}</span><span>{lkr(ceb.amount)}</span>
            </p>
          </div>

          {/* NWSDB blocks */}
          <div className="card overflow-hidden">
            <div className="px-4 py-2.5 bg-paper-50 border-b border-paper-100 flex items-center justify-between">
              <p className="eyebrow !text-[9.5px]">NWSDB marginal blocks</p>
              <Chip className={tone.lagoon}>{water} m³</Chip>
            </div>
            <table className="w-full">
              <thead><tr className="border-b border-paper-100"><th className="th">Block</th><th className="th text-right">Units</th><th className="th text-right">Rate</th><th className="th text-right">Amount</th></tr></thead>
              <tbody>
                {w.lines.map((l) => (
                  <tr key={l.label} className="border-b border-paper-50">
                    <td className="td font-mono text-[11.5px]">{l.label}</td>
                    <td className="td text-right font-mono text-[11.5px]">{l.units}</td>
                    <td className="td text-right font-mono text-[11.5px]">Rs {l.rate}</td>
                    <td className="td text-right font-mono text-[11.5px] font-semibold">{lkr(l.amount)}</td>
                  </tr>
                ))}
                {NWSDB_BLOCKS.filter((b) => !w.lines.some((l) => l.label === b.label)).map((b) => (
                  <tr key={b.label} className="border-b border-paper-50 opacity-40">
                    <td className="td font-mono text-[11.5px]">{b.label}</td><td className="td text-right font-mono text-[11.5px]">0</td>
                    <td className="td text-right font-mono text-[11.5px]">Rs {b.rate}</td><td className="td text-right font-mono text-[11.5px]">—</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="px-4 py-2.5 bg-paper-50 font-mono text-[11.5px] text-ink-900 font-semibold flex justify-between">
              <span>+ meter rent Rs {NWSDB_METER_RENT}</span><span>{lkr(w.amount)}</span>
            </p>
          </div>
        </div>

        {/* totals */}
        <div className="card p-5">
          <div className="grid sm:grid-cols-2 gap-x-10 gap-y-2 text-[13px]">
            <p className="flex justify-between"><span className="text-stone-500">Base rent</span><span className="font-mono tabular font-semibold">{lkr(rent)}</span></p>
            <p className="flex justify-between"><span className="text-stone-500">CEB electricity</span><span className="font-mono tabular font-semibold">{lkr(ceb.amount)}</span></p>
            <p className="flex justify-between"><span className="text-stone-500">NWSDB water</span><span className="font-mono tabular font-semibold">{lkr(w.amount)}</span></p>
            <p className="flex justify-between"><span className="text-stone-500">Late penalty {fee === 0 && "(within grace)"}</span><span className={`font-mono tabular font-semibold ${fee ? "text-brick-600" : ""}`}>{lkr(fee)}</span></p>
          </div>
          <div className="flex items-center justify-between border-t-2 border-ink-900 mt-3 pt-3">
            <div>
              <p className="font-display font-bold text-[14px] text-ink-950">Invoice total</p>
              <p className="font-mono text-[10.5px] text-stone-400">stamp duty on a {term}-month lease at this rent: {lkr(duty)} (1%)</p>
            </div>
            <p className="font-display font-extrabold text-[28px] text-ink-950 tabular">{lkr(total)}</p>
          </div>
          <div className="mt-4">
            <button className="btn btn-ghost !h-8" onClick={() => setShowSms(!showSms)}>
              <Plug size={13} /> {showSms ? "Hide" : "Show"} gateway SMS payload
            </button>
            {showSms && (
              <motion.pre initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="mt-3 rounded-lg bg-ink-950 text-[10.5px] leading-relaxed text-[#cfe0d4] p-4 overflow-x-auto">
                {gatewayPayload(smsEntry)}
              </motion.pre>
            )}
          </div>
        </div>

        <p className="font-mono text-[10.5px] text-stone-400 px-1">
          Identical pure functions power the billing engine in this demo (src/lib/calc.ts): slab lookup for CEB, marginal blocks for NWSDB, grace-aware penalties, 1% stamp duty and escrow balance.
        </p>
      </motion.div>
    </div>
  );
}
