import { useMemo, useState, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard, Building2, Users, Receipt, Wrench, Globe2, ScrollText, Database,
  Search, Bell, ArrowDownRight, ArrowUpRight, Radio,
} from "lucide-react";
import { useStore } from "../store";
import type { ViewId } from "../lib/types";
import { outstandingOf } from "../lib/calc";
import { daysOverdue, lkr } from "../lib/money";

const NAV: { id: ViewId; label: string; icon: ReactNode; sub: string }[] = [
  { id: "dashboard", label: "Command Deck", icon: <LayoutDashboard size={17} />, sub: "Portfolio pulse" },
  { id: "properties", label: "Properties & Units", icon: <Building2 size={17} />, sub: "4 properties · 11 units" },
  { id: "tenants", label: "Tenants & Lease Vault", icon: <Users size={17} />, sub: "Directory · key money" },
  { id: "invoices", label: "Invoices & Payments", icon: <Receipt size={17} />, sub: "Billing engine" },
  { id: "maintenance", label: "Maintenance", icon: <Wrench size={17} />, sub: "Tickets & vendors" },
  { id: "owners", label: "Owner Portal", icon: <Globe2 size={17} />, sub: "NRSL payouts" },
  { id: "notices", label: "Legal Notices", icon: <ScrollText size={17} />, sub: "Lease Act No. 11 of 2023" },
  { id: "blueprint", label: "System Blueprint", icon: <Database size={17} />, sub: "Schema & calc engine" },
];

export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="7" fill="#17382A" />
      <path d="M6 17 16 8l10 9" fill="none" stroke="#EFAF45" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10 20v6h12v-6" fill="none" stroke="#F0F1E8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="16" cy="22.4" r="1.7" fill="#EFAF45" />
    </svg>
  );
}

function Sidebar() {
  const view = useStore((s) => s.nav.view);
  const go = useStore((s) => s.go);
  const fx = useStore((s) => s.fx);
  return (
    <aside className="hidden lg:flex w-[248px] shrink-0 flex-col bg-rail text-paper-100 sticky top-0 h-screen z-40">
      <div className="flex items-center gap-3 px-5 h-[64px] border-b border-white/5">
        <LogoMark />
        <div className="leading-tight">
          <p className="font-display font-bold text-[15.5px] tracking-tight text-paper-50">LankaRent <span className="text-gold-400">OS</span></p>
          <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#8FA79A]">Colombo · Kandy ops</p>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-0.5">
        {NAV.map((n) => {
          const active = view === n.id;
          return (
            <button
              key={n.id}
              onClick={() => go(n.id)}
              className={`group w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-all duration-150 cursor-pointer ${
                active ? "bg-white/[0.07] text-paper-50" : "text-[#9DB3A6] hover:text-paper-100 hover:bg-white/[0.04] hover:translate-x-0.5"
              }`}
            >
              <span className={`relative flex h-8 w-8 items-center justify-center rounded-md transition-colors ${active ? "bg-gold-400/15 text-gold-400" : "text-[#7E9588] group-hover:text-gold-300"}`}>
                {n.icon}
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold leading-tight">{n.label}</span>
                <span className="block text-[10.5px] text-[#7E9588] font-mono">{n.sub}</span>
              </span>
              {active && <motion.span layoutId="nav-rail" className="ml-auto h-5 w-[3px] rounded-full bg-gold-400" />}
            </button>
          );
        })}
      </nav>
      <div className="px-4 pb-4 space-y-3">
        <div className="rounded-lg bg-white/[0.05] border border-white/5 px-3.5 py-3">
          <div className="flex items-center gap-2 text-[#8FA79A]">
            <Radio size={12} className="text-gold-400" />
            <span className="font-mono text-[10px] uppercase tracking-[0.15em]">CBSL USD/LKR</span>
          </div>
          <p className="font-display font-bold text-[19px] text-paper-50 tabular mt-1">{fx.toFixed(2)}</p>
          <p className="font-mono text-[10px] text-[#7E9588]">indicative buying rate · live</p>
        </div>
        <div className="flex items-center gap-2.5 px-1">
          <span className="h-8 w-8 rounded-full bg-gold-400 text-ink-950 font-display font-bold text-[13px] flex items-center justify-center">SP</span>
          <div className="leading-tight min-w-0">
            <p className="text-[12.5px] font-semibold text-paper-100 truncate">Sanduni Perera</p>
            <p className="font-mono text-[10px] text-[#7E9588]">Portfolio Manager</p>
          </div>
        </div>
      </div>
    </aside>
  );
}

function SearchBox() {
  const [q, setQ] = useState("");
  const [focus, setFocus] = useState(false);
  const { tenants, invoices, units, payments } = useStore();
  const go = useStore((s) => s.go);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    const out: { kind: string; label: string; meta: string; act: () => void }[] = [];
    tenants.filter((t) => t.name.toLowerCase().includes(s) || (t.nic ?? "").toLowerCase().includes(s)).slice(0, 3)
      .forEach((t) => out.push({ kind: "Tenant", label: t.name, meta: t.nic ?? t.passport ?? "", act: () => go("tenants", { tenantId: t.id }) }));
    invoices.filter((i) => i.number.toLowerCase().includes(s)).slice(0, 3)
      .forEach((i) => out.push({ kind: "Invoice", label: i.number, meta: lkr(i.total), act: () => go("invoices", { invoiceId: i.id }) }));
    units.filter((u) => u.label.toLowerCase().includes(s) || u.meterNo.toLowerCase().includes(s)).slice(0, 2)
      .forEach((u) => out.push({ kind: "Unit", label: u.label, meta: u.meterNo, act: () => u.tenantId ? go("tenants", { tenantId: u.tenantId }) : go("properties") }));
    return out.slice(0, 6);
  }, [q, tenants, invoices, units, go]);

  void payments;

  return (
    <div className="relative hidden md:block w-[300px]">
      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => setFocus(true)}
        onBlur={() => setTimeout(() => setFocus(false), 150)}
        placeholder="Search tenant, NIC, invoice, unit…"
        className="input !pl-9 !bg-paper-100 !border-transparent focus:!bg-white focus:!border-paper-300"
      />
      <AnimatePresence>
        {focus && q.trim().length >= 2 && (
          <motion.div
            initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }}
            className="absolute top-11 left-0 right-0 card shadow-lift overflow-hidden z-50"
          >
            {results.length === 0 && <p className="px-4 py-3 text-[12.5px] text-stone-500">No matches for “{q}”</p>}
            {results.map((r, i) => (
              <button key={i} onMouseDown={r.act} className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-paper-100 transition-colors cursor-pointer">
                <span className="chip bg-ink-900 text-paper-100 !text-[10px]">{r.kind}</span>
                <span className="text-[13px] font-semibold text-ink-900 truncate">{r.label}</span>
                <span className="ml-auto font-mono text-[11px] text-stone-500">{r.meta}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function FxTicker() {
  const fx = useStore((s) => s.fx);
  const history = useStore((s) => s.fxHistory);
  const prev = history[history.length - 2] ?? fx;
  const up = fx >= prev;
  return (
    <div className="hidden sm:flex items-center gap-2 rounded-lg border border-paper-200 bg-white px-3 h-9">
      <span className={`h-1.5 w-1.5 rounded-full ${up ? "bg-pine-500" : "bg-brick-500"} pulse-dot`} />
      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-stone-500">USD/LKR</span>
      <AnimatePresence mode="popLayout">
        <motion.span
          key={fx}
          initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 8, opacity: 0 }}
          className="font-mono text-[12.5px] font-semibold text-ink-900 tabular"
        >
          {fx.toFixed(2)}
        </motion.span>
      </AnimatePresence>
      {up ? <ArrowUpRight size={13} className="text-pine-500" /> : <ArrowDownRight size={13} className="text-brick-500" />}
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const view = useStore((s) => s.nav.view);
  const go = useStore((s) => s.go);
  const invoices = useStore((s) => s.invoices);
  const payments = useStore((s) => s.payments);
  const current = NAV.find((n) => n.id === view)!;
  const overdueCount = invoices.filter((i) => (i.status === "overdue" || i.status === "partial") && outstandingOf(i, payments) > 0 && daysOverdue(i.dueOn) > 0).length;

  return (
    <div className="app-chrome flex min-h-screen bg-topo">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-[64px] flex items-center gap-3 px-4 sm:px-6 border-b border-paper-200 bg-paper-50/85 backdrop-blur">
          <div className="lg:hidden flex items-center gap-2">
            <LogoMark size={30} />
          </div>
          <div className="min-w-0">
            <h1 className="font-display font-bold text-[17px] sm:text-[19px] text-ink-950 tracking-tight leading-tight truncate">{current.label}</h1>
            <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-stone-500 hidden sm:block">{current.sub}</p>
          </div>
          <div className="ml-auto flex items-center gap-2.5">
            <SearchBox />
            <FxTicker />
            <button
              onClick={() => go("invoices", { invoiceFilter: "overdue" })}
              className="relative h-9 w-9 rounded-lg border border-paper-200 bg-white flex items-center justify-center text-ink-600 hover:border-ink-400 hover:text-ink-900 transition-colors cursor-pointer"
              title="Overdue invoices"
            >
              <Bell size={16} />
              {overdueCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 h-[18px] min-w-[18px] px-1 rounded-full bg-brick-500 text-paper-50 text-[10px] font-bold flex items-center justify-center">
                  {overdueCount}
                </span>
              )}
            </button>
          </div>
        </header>

        <div className="lg:hidden flex gap-1.5 px-3 py-2 overflow-x-auto border-b border-paper-200 bg-white/70">
          {NAV.map((n) => (
            <button
              key={n.id}
              onClick={() => go(n.id)}
              className={`chip !h-8 !px-3 shrink-0 border transition-colors cursor-pointer ${
                view === n.id ? "bg-ink-900 text-paper-50 border-ink-900" : "bg-white text-ink-600 border-paper-300"
              }`}
            >
              {n.icon}
              {n.label}
            </button>
          ))}
        </div>

        <main className="flex-1 min-w-0 px-4 sm:px-6 py-6">{children}</main>

        <footer className="px-4 sm:px-6 py-4 border-t border-paper-200 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-stone-500 font-mono">
          <span>LankaRent OS v2.4 · agent build</span>
          <span className="hidden sm:inline">Lease Act No. 11 of 2023 workflows enabled</span>
          <span className="ml-auto">data stays on this device · demo ledger</span>
        </footer>
      </div>
    </div>
  );
}
