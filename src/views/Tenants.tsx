import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Search, BadgeCheck, ShieldCheck, ShieldAlert, FileSignature, KeyRound, ScrollText, Receipt, PhoneCall, Mail } from "lucide-react";
import { useStore } from "../store";
import { keyMoneyBalance, outstandingOf } from "../lib/calc";
import { daysUntil, fmtDate, fmtDateLong, lkr, maskNic, monthShort, timeAgo } from "../lib/money";
import { Chip, Empty, statusTone, tone } from "../components/ui";

type Filter = "all" | "active" | "expiring";

export default function Tenants() {
  const { tenants, units, leases, kmEntries, invoices, payments, properties } = useStore();
  const go = useStore((s) => s.go);
  const navTenant = useStore((s) => s.nav.tenantId);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const rows = useMemo(() => {
    return tenants
      .map((t) => {
        const lease = leases.find((l) => l.tenantId === t.id);
        const unit = units.find((u) => u.tenantId === t.id);
        return { t, lease, unit };
      })
      .filter(({ t, lease }) => {
        const s = q.trim().toLowerCase();
        const matchQ = !s || t.name.toLowerCase().includes(s) || (t.nic ?? "").toLowerCase().includes(s) || (unitOf(t.id)?.label.toLowerCase().includes(s) ?? false);
        const matchF = filter === "all" || (lease ? lease.status === filter : false);
        return matchQ && matchF;
      });

    function unitOf(id: string) {
      return units.find((u) => u.tenantId === id);
    }
  }, [tenants, leases, units, q, filter]);

  const selectedId = navTenant ?? rows[0]?.t.id ?? null;
  const sel = rows.find((r) => r.t.id === selectedId) ?? (selectedId ? {
    t: tenants.find((t) => t.id === selectedId)!,
    lease: leases.find((l) => l.tenantId === selectedId),
    unit: units.find((u) => u.tenantId === selectedId),
  } : null);

  const counts = {
    all: tenants.length,
    active: leases.filter((l) => l.status === "active").length,
    expiring: leases.filter((l) => l.status === "expiring").length,
  };

  return (
    <div className="grid grid-cols-12 gap-4 items-start">
      {/* directory */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="col-span-12 lg:col-span-5 card overflow-hidden">
        <div className="p-4 border-b border-paper-100 space-y-3">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, NIC or unit…" className="input !pl-9" />
          </div>
          <div className="flex gap-1.5">
            {(["all", "active", "expiring"] as Filter[]).map((f) => (
              <button key={f} onClick={() => setFilter(f)}
                className={`chip !h-7 !px-3 border transition-colors cursor-pointer ${filter === f ? "bg-ink-900 text-paper-50 border-ink-900" : "bg-white text-ink-600 border-paper-300 hover:border-ink-400"}`}>
                {f === "all" ? "All" : f === "active" ? "Active" : "Expiring soon"}
                <span className="font-mono opacity-60">{counts[f]}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="max-h-[640px] overflow-y-auto divide-y divide-paper-100">
          {rows.length === 0 && <Empty text="No tenants match" hint="Try a different name, NIC number or unit label." />}
          {rows.map(({ t, lease, unit }) => {
            const active = t.id === selectedId;
            return (
              <button key={t.id} onClick={() => go("tenants", { tenantId: t.id })}
                className={`w-full text-left px-4 py-3 flex items-center gap-3 transition-colors cursor-pointer ${active ? "bg-pine-100/60" : "hover:bg-paper-50"}`}>
                <span className={`h-9 w-9 shrink-0 rounded-full flex items-center justify-center font-display font-bold text-[12.5px] ${active ? "bg-pine-600 text-paper-50" : "bg-paper-100 text-ink-600"}`}>
                  {t.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="text-[13.5px] font-semibold text-ink-900 truncate">{t.name}</span>
                    {t.policeRegistered ? <ShieldCheck size={13} className="text-pine-500 shrink-0" /> : <ShieldAlert size={13} className="text-gold-500 shrink-0" />}
                  </span>
                  <span className="block font-mono text-[10.5px] text-stone-500 truncate">{unit?.label} · {maskNic(t.nic ?? t.passport)} · since {monthShort(t.since.slice(0, 7))}</span>
                </span>
                {lease && (
                  <Chip className={lease.status === "expiring" ? tone.gold : lease.status === "active" ? tone.pine : tone.brick}>
                    {lease.status === "expiring" ? `${daysUntil(lease.end)}d left` : lease.status}
                  </Chip>
                )}
              </button>
            );
          })}
        </div>
      </motion.div>

      {/* detail */}
      <div className="col-span-12 lg:col-span-7 space-y-4">
        {!sel ? (
          <div className="card"><Empty text="Select a tenant" hint="Pick a tenant from the directory to open their file." /></div>
        ) : (
          <TenantFile key={sel.t.id} tenantId={sel.t.id} />
        )}
      </div>
    </div>
  );
}

function TenantFile({ tenantId }: { tenantId: string }) {
  const { tenants, units, leases, kmEntries, invoices, payments, properties } = useStore();
  const go = useStore((s) => s.go);
  const t = tenants.find((x) => x.id === tenantId)!;
  const unit = units.find((u) => u.tenantId === tenantId);
  const lease = leases.find((l) => l.tenantId === tenantId);
  const property = unit && properties.find((p) => p.id === unit.propertyId);
  const km = lease ? kmEntries.filter((k) => k.leaseId === lease.id) : [];
  const bal = keyMoneyBalance(km);
  const tInvoices = invoices.filter((i) => i.tenantId === tenantId).sort((a, b) => b.period.localeCompare(a.period)).slice(0, 4);

  let running = 0;
  const ledger = km.map((e) => {
    running += e.kind === "held" || e.kind === "top_up" ? e.amount : -e.amount;
    return { ...e, running };
  });

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      {/* identity card */}
      <div className="card p-5">
        <div className="flex flex-wrap items-start gap-4">
          <span className="h-14 w-14 rounded-xl bg-ink-900 text-gold-400 flex items-center justify-center font-display font-extrabold text-[19px]">
            {t.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display font-extrabold text-[21px] text-ink-950 tracking-tight">{t.name}</h2>
              {t.policeRegistered
                ? <Chip className={tone.pine}><ShieldCheck size={11} /> Police registered</Chip>
                : <Chip className={tone.gold}><ShieldAlert size={11} /> Police form pending</Chip>}
              <Chip className={tone.ink}>{t.docs} documents on file</Chip>
            </div>
            <p className="text-[12.5px] text-stone-600 mt-1">{t.employer} · tenant since {fmtDateLong(t.since)}</p>
          </div>
          <button className="btn btn-ghost" onClick={() => go("notices", { noticeTenantId: t.id })}><ScrollText size={15} /> Draft notice</button>
        </div>
        <div className="grid sm:grid-cols-3 gap-3 mt-4">
          <div className="rounded-lg bg-paper-50 border border-paper-100 p-3">
            <p className="eyebrow !text-[9.5px] mb-1 flex items-center gap-1"><BadgeCheck size={11} /> NIC / Passport</p>
            <p className="font-mono text-[13px] font-semibold text-ink-900">{t.nic ?? t.passport}</p>
            <p className="text-[10.5px] text-stone-500">scan verified · KYC complete</p>
          </div>
          <div className="rounded-lg bg-paper-50 border border-paper-100 p-3">
            <p className="eyebrow !text-[9.5px] mb-1 flex items-center gap-1"><PhoneCall size={11} /> Contact</p>
            <p className="font-mono text-[12.5px] font-semibold text-ink-900">{t.phone}</p>
            <p className="text-[10.5px] text-stone-500 flex items-center gap-1 truncate"><Mail size={10} /> {t.email}</p>
          </div>
          <div className="rounded-lg bg-paper-50 border border-paper-100 p-3">
            <p className="eyebrow !text-[9.5px] mb-1">Emergency contact</p>
            <p className="text-[12.5px] font-semibold text-ink-900">{t.emergency.name}</p>
            <p className="font-mono text-[10.5px] text-stone-500">{t.emergency.phone}</p>
          </div>
        </div>
      </div>

      {/* lease vault */}
      {lease && (
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <FileSignature size={16} className="text-pine-600" />
            <h3 className="font-display font-bold text-[15px] text-ink-950">Notarized lease vault</h3>
            <span className="font-mono text-[11px] text-stone-400 ml-1">{lease.ref}</span>
            <Chip className={`${lease.status === "expiring" ? tone.gold : tone.pine} ml-auto`}>
              {lease.status === "expiring" ? `expires in ${daysUntil(lease.end)} days` : "active"}
            </Chip>
          </div>
          <div className="grid sm:grid-cols-2 gap-x-6 gap-y-3">
            <div>
              <p className="eyebrow !text-[9.5px]">Term</p>
              <p className="text-[13px] font-semibold text-ink-900 mt-0.5">{fmtDate(lease.start)} → {fmtDate(lease.end)} <span className="text-stone-400 font-normal">({lease.termMonths} months)</span></p>
            </div>
            <div>
              <p className="eyebrow !text-[9.5px]">Contract rent</p>
              <p className="font-mono text-[13px] font-semibold text-ink-900 mt-0.5">{lease.currency === "USD" ? `$${lease.monthlyRent.toLocaleString()} /mo` : `${lkr(lease.monthlyRent)} /mo`}</p>
            </div>
            <div>
              <p className="eyebrow !text-[9.5px]">Stamp duty · 1% of lease value</p>
              <p className="flex items-center gap-2 mt-0.5">
                <span className="font-mono text-[13px] font-semibold text-ink-900">{lease.currency === "USD" ? `$${lease.stampDuty.toLocaleString()}` : lkr(lease.stampDuty)}</span>
                {lease.stampDutyPaid
                  ? <Chip className={tone.pine}>paid · stamped deed filed</Chip>
                  : <Chip className={tone.brick}>pending — enforcement risk</Chip>}
              </p>
            </div>
            <div>
              <p className="eyebrow !text-[9.5px]">Notarization</p>
              <p className="flex items-center gap-2 mt-0.5">
                {lease.notarized
                  ? <><span className="font-mono text-[13px] font-semibold text-ink-900">{lease.attestationNo}</span><Chip className={tone.pine}>attested {fmtDate(lease.notarizedOn!)}</Chip></>
                  : <Chip className={tone.brick}>not attested — Lease Act protection limited</Chip>}
              </p>
            </div>
          </div>
          {lease.status === "expiring" && (
            <div className="mt-4 rounded-lg border border-gold-300 bg-gold-100/60 px-4 py-3 flex flex-wrap items-center gap-3">
              <p className="text-[12.5px] text-gold-600 font-semibold">Renewal window open — statutory 30-day notice period applies under the Lease Act No. 11 of 2023.</p>
              <button className="btn btn-gold !h-8 ml-auto" onClick={() => go("notices", { noticeTenantId: t.id })}>Open notice generator</button>
            </div>
          )}
        </div>
      )}

      {/* key money ledger */}
      {lease && (
        <div className="card overflow-hidden">
          <div className="flex items-center gap-2 px-5 pt-4 pb-3">
            <KeyRound size={16} className="text-gold-500" />
            <h3 className="font-display font-bold text-[15px] text-ink-950">Key money escrow ledger</h3>
            <span className="ml-auto font-mono text-[11px] text-stone-400">{lease.currency} · double-entry</span>
          </div>
          <table className="w-full">
            <thead><tr className="border-y border-paper-100 bg-paper-50">
              <th className="th">Date</th><th className="th">Entry</th><th className="th hidden sm:table-cell">Note</th><th className="th text-right">Amount</th><th className="th text-right">Balance</th>
            </tr></thead>
            <tbody>
              {ledger.map((e) => (
                <tr key={e.id} className="hover:bg-paper-50 transition-colors">
                  <td className="td font-mono text-[11.5px] whitespace-nowrap">{fmtDate(e.date)}</td>
                  <td className="td">
                    <Chip className={e.kind === "held" || e.kind === "top_up" ? tone.pine : e.kind === "deduction" ? tone.brick : tone.lagoon}>{e.kind.replace("_", " ")}</Chip>
                  </td>
                  <td className="td text-[12px] text-stone-600 hidden sm:table-cell max-w-[220px]">{e.note} <span className="font-mono text-[10px] text-stone-400">· {e.ref}</span></td>
                  <td className={`td text-right font-mono tabular font-semibold ${e.kind === "deduction" || e.kind === "refund" ? "text-brick-600" : "text-pine-600"}`}>
                    {e.kind === "deduction" || e.kind === "refund" ? "−" : "+"}{(lease.currency === "USD" ? "$" : "") + e.amount.toLocaleString()}
                  </td>
                  <td className="td text-right font-mono tabular font-bold text-ink-900">{(lease.currency === "USD" ? "$" : "") + e.running.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="px-5 py-3 bg-paper-50 border-t border-paper-100 flex items-center gap-2 text-[12px] text-stone-600">
            <span>Held in escrow for <span className="font-semibold text-ink-900">{unit?.label}</span>:</span>
            <span className="font-mono font-bold text-[14px] text-ink-900 tabular">{(lease.currency === "USD" ? "$" : "") + bal.toLocaleString()}</span>
            <span className="ml-auto font-mono text-[10.5px] text-stone-400">refundable within 14 days of handover, less lawful deductions</span>
          </div>
        </div>
      )}

      {/* recent invoices */}
      <div className="card overflow-hidden">
        <div className="flex items-center gap-2 px-5 pt-4 pb-3">
          <Receipt size={15} className="text-lagoon-500" />
          <h3 className="font-display font-bold text-[15px] text-ink-950">Recent invoices</h3>
        </div>
        <ul className="divide-y divide-paper-100">
          {tInvoices.map((i) => {
            const out = outstandingOf(i, payments);
            return (
              <li key={i.id}>
                <button onClick={() => go("invoices", { invoiceId: i.id })} className="w-full flex items-center gap-3 px-5 py-2.5 hover:bg-paper-50 transition-colors cursor-pointer">
                  <span className="font-mono text-[11.5px] text-stone-500 w-24 text-left">{i.number.slice(-7)}</span>
                  <span className="text-[12.5px] font-semibold text-ink-900">{monthShort(i.period)} cycle</span>
                  {out > 0 && i.status !== "paid" && <span className="font-mono text-[11px] text-brick-600">· {lkr(out)} due</span>}
                  <span className="ml-auto font-mono text-[12.5px] font-bold text-ink-900 tabular">{lkr(i.total)}</span>
                  <Chip className={statusTone(i.status)}>{i.status}</Chip>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <p className="font-mono text-[10.5px] text-stone-400 px-1">
        Onboarding file: NIC scan, employment proof, signed inventory & {property ? property.city : ""} police station registration — retained per CMA & local authority requirements. Last sync {timeAgo(new Date(Date.now() - 3600_000).toISOString())}.
      </p>
    </motion.div>
  );
}
