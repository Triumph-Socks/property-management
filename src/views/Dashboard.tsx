import { motion } from "framer-motion";
import {
  ArrowRight, CalendarClock, ShieldAlert, Stamp, Wrench, MessageSquare, Banknote, KeyRound,
} from "lucide-react";
import { useStore } from "../store";
import { outstandingOf, agingBucket, keyMoneyBalance, paidToDate } from "../lib/calc";
import { daysOverdue, daysUntil, fmtDate, fmtDateLong, lkr, lkrCompact, monthKey, monthLabel, monthShort, shiftMonth, timeAgo } from "../lib/money";
import { Chip, Ring, Spark, Bars, statusTone, tone, PRIORITY_META, TICKET_STATUS_META, stagger, rise } from "../components/ui";

function Card({ children, className = "", onClick }: { children: React.ReactNode; className?: string; onClick?: () => void }) {
  return (
    <motion.div variants={rise} onClick={onClick} className={`card p-5 relative overflow-hidden transition-all duration-200 ${onClick ? "cursor-pointer hover:shadow-lift hover:-translate-y-0.5 hover:border-paper-300" : ""} ${className}`}>
      {children}
    </motion.div>
  );
}

export default function Dashboard() {
  const store = useStore();
  const { invoices, payments, units, tenants, leases, kmEntries, tickets, vendors, sms, activity, fx, fxHistory, properties } = store;
  const go = useStore((s) => s.go);

  const m0 = monthKey(new Date());
  const m1 = shiftMonth(m0, -1);

  /* cycle = the period whose 5th due date has most recently passed */
  const nowDay = new Date().getDate();
  const cyclePeriod = nowDay > 5 ? m0 : m1;
  const cycle = invoices.filter((i) => i.period === cyclePeriod);
  const billed = cycle.reduce((s, i) => s + i.total, 0);
  const collected = cycle.reduce((s, i) => s + paidToDate(i.id, payments), 0);
  const pct = billed ? Math.round((collected / billed) * 100) : 0;

  const overdueList = invoices
    .filter((i) => outstandingOf(i, payments) > 0 && daysOverdue(i.dueOn) > 0)
    .sort((a, b) => daysOverdue(b.dueOn) - daysOverdue(a.dueOn));
  const overdueTotal = overdueList.reduce((s, i) => s + outstandingOf(i, payments), 0);

  /* revenue last 6 months from payments received */
  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(m0, i - 5));
  const revenue = months.map((m) =>
    payments.filter((p) => monthKey(new Date(p.paidOn)) === m).reduce((s, p) => s + p.amount, 0),
  );

  const occupied = units.filter((u) => u.status === "occupied").length;
  const occupancy = Math.round((occupied / units.length) * 100);
  const rentRoll = units
    .filter((u) => u.tenantId)
    .reduce((s, u) => s + (u.rentCurrency === "USD" ? u.monthlyRent * fx : u.monthlyRent), 0);

  const escrow = leases.reduce((s, ls) => s + keyMoneyBalance(kmEntries.filter((k) => k.leaseId === ls.id)) * (ls.currency === "USD" ? fx : 1), 0);

  const openTickets = tickets.filter((t) => t.status !== "done");
  const smsFeed = sms.slice(0, 4);
  const renewals = leases.filter((l) => l.status !== "expired" && daysUntil(l.end) <= 60);
  const stampFlags = leases.filter((l) => !l.stampDutyPaid).length;
  const notaryFlags = leases.filter((l) => !l.notarized).length;

  const prev = fxHistory[fxHistory.length - 2] ?? fx;
  const fxUp = fx >= prev;
  const tenantOf = (id: string) => tenants.find((t) => t.id === id);
  const unitOf = (id: string) => units.find((u) => u.id === id);

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-5">
      {/* header row */}
      <motion.div variants={rise} className="flex flex-wrap items-end gap-4">
        <div>
          <p className="eyebrow">ආයුබෝවන් · {fmtDateLong(new Date().toISOString())}</p>
          <h2 className="font-display font-extrabold text-[26px] sm:text-[32px] tracking-tight text-ink-950 leading-tight mt-1">
            The portfolio is <span className="text-pine-600">{pct}% collected</span> for {monthLabel(cyclePeriod)}.
          </h2>
          <p className="text-[13px] text-stone-600 mt-1">
            {lkrCompact(overdueTotal)} sits in {overdueList.length} overdue ledger{overdueList.length === 1 ? "" : "s"} · {openTickets.length} maintenance ticket{openTickets.length === 1 ? "" : "s"} in flight · {occupancy}% occupied across {properties.length} properties.
          </p>
        </div>
        <div className="ml-auto flex gap-2">
          <button className="btn btn-ghost" onClick={() => go("notices")}><CalendarClock size={15} /> Draft a notice</button>
          <button className="btn btn-primary" onClick={() => go("invoices", { invoiceFilter: "overdue" })}><Banknote size={15} /> Collect {lkrCompact(overdueTotal)}</button>
        </div>
      </motion.div>

      <div className="grid grid-cols-12 gap-4">
        {/* collection ring */}
        <Card className="col-span-12 lg:col-span-4 lg:row-span-2 flex flex-col">
          <div className="flex items-center justify-between">
            <p className="eyebrow">Rent collection · {monthShort(cyclePeriod)}</p>
            <Chip className={tone.ink}>cycle closed 5th</Chip>
          </div>
          <div className="flex-1 flex items-center justify-center py-5">
            <Ring pct={pct} size={172} stroke={14} label={
              <>
                <span className="font-display font-extrabold text-[34px] text-ink-950 tabular leading-none">{pct}<span className="text-[18px]">%</span></span>
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-stone-500 mt-1.5">of billed rent</span>
              </>
            } />
          </div>
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="rounded-lg bg-paper-100 px-3 py-2.5">
              <p className="font-mono font-bold text-[15px] text-ink-900 tabular">{lkrCompact(collected)}</p>
              <p className="text-[10.5px] text-stone-500">collected</p>
            </div>
            <div className="rounded-lg bg-paper-100 px-3 py-2.5">
              <p className="font-mono font-bold text-[15px] text-ink-900 tabular">{lkrCompact(billed)}</p>
              <p className="text-[10.5px] text-stone-500">billed</p>
            </div>
          </div>
          <button onClick={() => go("invoices", { invoiceFilter: "overdue" })} className="btn btn-primary w-full mt-4">
            Work the overdue queue <ArrowRight size={15} />
          </button>
        </Card>

        {/* revenue trend */}
        <Card className="col-span-12 md:col-span-6 lg:col-span-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="eyebrow">Cash received · 6 months</p>
              <p className="font-display font-extrabold text-[24px] text-ink-950 tabular mt-1">{lkrCompact(revenue.reduce((a, b) => a + b, 0))}</p>
            </div>
            <Chip className={tone.pine}>CEFT · SLIPS · cash · card</Chip>
          </div>
          <div className="h-[132px]">
            <Bars data={revenue} labels={months.map(monthShort)} format={lkrCompact} highlight={nowDay > 5 ? 5 : 4} />
          </div>
        </Card>

        {/* FX + SMS quick */}
        <Card className="col-span-12 md:col-span-6 lg:col-span-3">
          <div className="flex items-center justify-between">
            <p className="eyebrow">CBSL USD/LKR</p>
            <Chip className={fxUp ? tone.pine : tone.brick}>{fxUp ? "▲" : "▼"} {Math.abs(fx - prev).toFixed(2)}</Chip>
          </div>
          <p className="font-display font-extrabold text-[30px] text-ink-950 tabular mt-2">{fx.toFixed(2)}</p>
          <div className="mt-2"><Spark data={fxHistory} stroke={fxUp ? "var(--color-pine-500)" : "var(--color-brick-500)"} /></div>
          <p className="font-mono text-[10px] text-stone-400 mt-2">refreshed from cbsl.gov.lk · used for USD leases & NRSL payouts</p>
        </Card>

        {/* overdue ledger */}
        <Card className="col-span-12 md:col-span-7 lg:col-span-5">
          <div className="flex items-center justify-between mb-3">
            <p className="eyebrow">Overdue rent ledger</p>
            <Chip className={tone.brick}>{lkrCompact(overdueTotal)} at risk</Chip>
          </div>
          <ul className="divide-y divide-paper-100 -mx-2">
            {overdueList.slice(0, 5).map((i) => {
              const t = tenantOf(i.tenantId);
              const u = unitOf(i.unitId);
              const d = daysOverdue(i.dueOn);
              return (
                <li key={i.id}>
                  <button onClick={() => go("invoices", { invoiceId: i.id })} className="w-full flex items-center gap-3 px-2 py-2.5 rounded-lg hover:bg-paper-100 transition-colors cursor-pointer text-left">
                    <span className={`h-8 w-8 shrink-0 rounded-md flex items-center justify-center font-display font-bold text-[12px] ${d > 45 ? "bg-brick-500 text-paper-50" : "bg-brick-100 text-brick-600"}`}>{u?.label.split(" ").pop()?.slice(0, 3)}</span>
                    <span className="min-w-0">
                      <span className="block text-[13px] font-semibold text-ink-900 truncate">{t?.name}</span>
                      <span className="block font-mono text-[10.5px] text-stone-500">{u?.label} · {monthShort(i.period)} · {agingBucket(d)}</span>
                    </span>
                    <span className="ml-auto text-right shrink-0">
                      <span className="block font-mono font-bold text-[13px] text-brick-600 tabular">{lkrCompact(outstandingOf(i, payments))}</span>
                      <span className="block font-mono text-[10px] text-stone-400">{d}d late</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {overdueList.length === 0 && <p className="text-[12.5px] text-stone-500 py-6 text-center">Ledger clean — nothing overdue. 🎉</p>}
        </Card>

        {/* maintenance queue */}
        <Card className="col-span-12 md:col-span-5 lg:col-span-4" onClick={() => go("maintenance")}>
          <div className="flex items-center justify-between mb-3">
            <p className="eyebrow">Maintenance queue</p>
            <Chip className={tone.lagoon}>{openTickets.length} open</Chip>
          </div>
          <ul className="space-y-2.5">
            {openTickets.slice(0, 4).map((t) => (
              <li key={t.id} className="flex items-center gap-2.5">
                <span className={`h-2 w-2 rounded-full shrink-0 ${PRIORITY_META[t.priority].dot}`} />
                <span className="text-[12.5px] font-semibold text-ink-900 truncate flex-1">{t.title}</span>
                <Chip className={TICKET_STATUS_META[t.status].chip + " !text-[10px]"}>{TICKET_STATUS_META[t.status].label}</Chip>
              </li>
            ))}
          </ul>
          {openTickets.length === 0 && <p className="text-[12.5px] text-stone-500 py-6 text-center">No open tickets.</p>}
        </Card>

        {/* occupancy + rent roll */}
        <Card className="col-span-12 md:col-span-4 lg:col-span-3">
          <p className="eyebrow">Occupancy</p>
          <div className="flex items-end gap-2 mt-2">
            <p className="font-display font-extrabold text-[34px] text-ink-950 tabular leading-none">{occupancy}%</p>
            <p className="text-[11px] text-stone-500 mb-1">{occupied}/{units.length} units let</p>
          </div>
          <div className="mt-3 flex gap-1 h-2 rounded-full overflow-hidden bg-paper-200">
            <motion.div className="bg-pine-500" initial={{ width: 0 }} animate={{ width: `${occupancy}%` }} transition={{ duration: 0.9, ease: "easeOut" }} />
          </div>
          <div className="mt-4 pt-3 border-t border-paper-100">
            <p className="text-[11px] text-stone-500">Monthly rent roll</p>
            <p className="font-mono font-bold text-[15px] text-ink-900 tabular">{lkrCompact(rentRoll)}</p>
          </div>
        </Card>

        {/* key money escrow */}
        <Card className="col-span-12 md:col-span-4 lg:col-span-3" onClick={() => go("tenants")}>
          <div className="flex items-center justify-between">
            <p className="eyebrow">Key money escrow</p>
            <KeyRound size={15} className="text-gold-500" />
          </div>
          <p className="font-display font-extrabold text-[26px] text-ink-950 tabular mt-2">{lkrCompact(escrow)}</p>
          <p className="text-[11px] text-stone-500 mt-1">held across {leases.length} active deposits · double-entry ledger</p>
          <div className="mt-3 flex items-center gap-1.5 text-[11px] font-mono text-pine-600"><ShieldAlert size={12} /> 1 consented deduction on file</div>
        </Card>

        {/* lease compliance */}
        <Card className="col-span-12 md:col-span-4 lg:col-span-3" onClick={() => go("notices")}>
          <div className="flex items-center justify-between">
            <p className="eyebrow">Lease Act compliance</p>
            <Stamp size={15} className="text-lagoon-500" />
          </div>
          <div className="mt-3 space-y-2">
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-stone-600">Stamp duty (1%) pending</span>
              <Chip className={stampFlags ? tone.brick : tone.pine}>{stampFlags} lease{stampFlags === 1 ? "" : "s"}</Chip>
            </div>
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-stone-600">Not attested yet</span>
              <Chip className={notaryFlags ? tone.gold : tone.pine}>{notaryFlags} lease{notaryFlags === 1 ? "" : "s"}</Chip>
            </div>
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-stone-600">Renewals ≤ 60 days</span>
              <Chip className={renewals.length ? tone.lagoon : tone.ink}>{renewals.length}</Chip>
            </div>
          </div>
        </Card>

        {/* SMS + activity feed */}
        <Card className="col-span-12 lg:col-span-5">
          <div className="flex items-center justify-between mb-3">
            <p className="eyebrow">Gateway traffic · Dialog & Mobitel</p>
            <MessageSquare size={14} className="text-ink-400" />
          </div>
          <ul className="space-y-2.5">
            {smsFeed.map((s) => (
              <li key={s.id} className="flex items-start gap-3 rounded-lg border border-paper-100 bg-paper-50 px-3 py-2.5">
                <Chip className={`${s.channel === "Dialog BizCRM" ? "bg-lagoon-100 text-lagoon-600" : "bg-gold-100 text-gold-600"} !text-[10px] shrink-0 mt-0.5`}>{s.channel.split(" ")[0]}</Chip>
                <div className="min-w-0">
                  <p className="text-[12px] text-ink-800 leading-snug line-clamp-2">{s.body}</p>
                  <p className="font-mono text-[10px] text-stone-400 mt-1">→ {s.to} · {s.segments} segment{s.segments > 1 ? "s" : ""} · {timeAgo(s.at)}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        {/* recent activity */}
        <Card className="col-span-12 lg:col-span-4">
          <p className="eyebrow mb-3">Ops activity</p>
          <ul className="space-y-3">
            {activity.slice(0, 5).map((a) => (
              <li key={a.id} className="flex items-start gap-3">
                <span className={`mt-0.5 h-6 w-6 shrink-0 rounded-md flex items-center justify-center ${
                  a.icon === "payment" ? "bg-pine-100 text-pine-600" : a.icon === "sms" ? "bg-lagoon-100 text-lagoon-600" : a.icon === "ticket" ? "bg-gold-100 text-gold-600" : "bg-paper-100 text-ink-500"
                }`}>
                  {a.icon === "payment" ? <Banknote size={12} /> : a.icon === "sms" ? <MessageSquare size={12} /> : a.icon === "ticket" ? <Wrench size={12} /> : <CalendarClock size={12} />}
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] text-ink-800 leading-snug">{a.text}</p>
                  <p className="font-mono text-[10px] text-stone-400">{timeAgo(a.at)}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <motion.div variants={rise} className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] font-mono text-stone-400 pt-1">
        <span>last reconciliation {fmtDate(new Date().toISOString())} 06:00 · CEFT CSV matched ±Rs 1</span>
        <span className="hidden md:inline">·</span>
        <span>{sms.length} SMS this month</span>
        <span className="hidden md:inline">·</span>
        <span>{vendors.length} vendors on panel</span>
      </motion.div>
    </motion.div>
  );
}
