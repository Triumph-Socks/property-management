import { useMemo, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { ScrollText, Copy, Printer, Check, Scale, AlertTriangle } from "lucide-react";
import { useStore } from "../store";
import { generateNotice, noticeToPlainText, type NoticeType } from "../lib/notices";
import { outstandingOf } from "../lib/calc";
import { daysUntil, fmtDate, lkr, monthLabel } from "../lib/money";
import { Chip, tone } from "../components/ui";

const SERIF = { fontFamily: "Georgia, 'Times New Roman', serif" } as const;

export default function Notices() {
  const { tenants, leases, units, properties, invoices, payments, fx } = useStore();
  const navTenant = useStore((s) => s.nav.noticeTenantId);
  const logNotice = useStore((s) => s.logNotice);
  const toast = useStore((s) => s.toast);

  const expiringFirst = [...leases].sort((a, b) => daysUntil(a.end) - daysUntil(b.end));
  const defaultLeaseId = (navTenant && leases.find((l) => l.tenantId === navTenant)?.id) || expiringFirst[0]?.id || leases[0]?.id;

  const [type, setType] = useState<NoticeType>("termination");
  const [leaseId, setLeaseId] = useState(defaultLeaseId ?? "");
  const [servedOn, setServedOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [servedBy, setServedBy] = useState("Sanduni Perera — Portfolio Manager, LankaRent Trustees (Pvt) Ltd");
  const [serverAddress, setServerAddress] = useState("58/2 Park Road, Bambalapitiya, Colombo 04");
  const [copied, setCopied] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [err, setErr] = useState("");

  const lease = leases.find((l) => l.id === leaseId);
  const tenant = lease && tenants.find((t) => t.id === lease.tenantId);
  const unit = lease && units.find((u) => u.id === lease.unitId);
  const property = unit && properties.find((p) => p.id === unit.propertyId);

  const tenantInvoices = invoices.filter((i) => i.tenantId === tenant?.id && i.status !== "draft");
  const arrears = tenantInvoices.reduce((s, i) => s + outstandingOf(i, payments), 0);
  const arrearsPeriods = [...new Set(tenantInvoices.filter((i) => outstandingOf(i, payments) > 0).map((i) => monthLabel(i.period)))].join(", ");
  const rentLkr = lease ? (lease.currency === "USD" ? Math.round(lease.monthlyRent * fx) : lease.monthlyRent) : 0;

  const doc = useMemo(() => {
    if (!lease || !tenant || !unit || !property || !servedOn) return null;
    return generateNotice({
      type,
      tenantName: tenant.name,
      tenantNic: tenant.nic ?? tenant.passport ?? "",
      unitLabel: unit.label,
      propertyAddress: property.address,
      leaseRef: lease.ref,
      leaseStart: lease.start,
      leaseEnd: lease.end,
      monthlyRentLkr: rentLkr,
      arrearsLkr: arrears,
      arrearsPeriods,
      servedOn: new Date(servedOn + "T09:00:00").toISOString(),
      servedBy,
      serverAddress,
    });
  }, [type, lease, tenant, unit, property, servedOn, servedBy, serverAddress, rentLkr, arrears, arrearsPeriods]);

  useEffect(() => {
    if (!printing) return;
    const t = setTimeout(() => window.print(), 120);
    const after = () => setPrinting(false);
    window.addEventListener("afterprint", after);
    return () => { clearTimeout(t); window.removeEventListener("afterprint", after); };
  }, [printing]);

  const copyText = async () => {
    if (!doc) return;
    try {
      await navigator.clipboard.writeText(noticeToPlainText(doc));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast("Clipboard unavailable in this browser", "warn");
    }
  };

  const log = () => {
    if (!doc || !tenant) return;
    logNotice(`${doc.title.toLowerCase()} prepared for ${tenant.name} (${lease!.ref}) — served ${fmtDate(new Date(servedOn + "T09:00:00").toISOString())}`);
    toast("Notice logged to the activity trail. Serve by registered post within 24 hours.", "ok");
  };

  return (
    <div className="grid grid-cols-12 gap-4 items-start">
      {/* form */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="col-span-12 lg:col-span-5 card p-5 space-y-4 lg:sticky lg:top-20">
        <div>
          <h2 className="font-display font-extrabold text-[19px] text-ink-950 tracking-tight">Notice generator</h2>
          <p className="text-[12.5px] text-stone-600 mt-0.5">Statutory wording for the Lease Act No. 11 of 2023 — review with counsel before service.</p>
        </div>

        <div>
          <label className="label">Notice type</label>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => setType("termination")}
              className={`rounded-lg border p-3 text-left transition-all cursor-pointer ${type === "termination" ? "border-pine-500 bg-pine-100/60 ring-2 ring-pine-500/15" : "border-paper-300 bg-white hover:border-ink-400"}`}>
              <p className="text-[13px] font-bold text-ink-900">30-day termination</p>
              <p className="text-[11px] text-stone-500 mt-0.5">Expiry / non-renewal · vacant possession</p>
            </button>
            <button onClick={() => setType("default")}
              className={`rounded-lg border p-3 text-left transition-all cursor-pointer ${type === "default" ? "border-brick-500 bg-brick-100/60 ring-2 ring-brick-500/15" : "border-paper-300 bg-white hover:border-ink-400"}`}>
              <p className="text-[13px] font-bold text-ink-900">Rent default demand</p>
              <p className="text-[11px] text-stone-500 mt-0.5">Arrears + penalty · 30 days to cure</p>
            </button>
          </div>
        </div>

        <div>
          <label className="label">Lease / tenant</label>
          <select className="input" value={leaseId} onChange={(e) => setLeaseId(e.target.value)}>
            {leases.map((l) => {
              const t = tenants.find((x) => x.id === l.tenantId);
              const u = units.find((x) => x.id === l.unitId);
              return <option key={l.id} value={l.id}>{t?.name} — {u?.label} ({l.ref.slice(-6)}) {l.status === "expiring" ? "· expiring" : ""}</option>;
            })}
          </select>
        </div>

        {lease && (
          <div className="rounded-lg bg-paper-50 border border-paper-100 p-3 grid grid-cols-2 gap-2 text-[11.5px]">
            <span className="text-stone-500">Lease ends</span><span className="font-mono font-semibold text-ink-900 text-right">{fmtDate(lease.end)} ({daysUntil(lease.end)}d)</span>
            <span className="text-stone-500">Monthly rent</span><span className="font-mono font-semibold text-ink-900 text-right">{lease.currency === "USD" ? `$${lease.monthlyRent.toLocaleString()}` : lkr(lease.monthlyRent)}</span>
            <span className="text-stone-500">Attested</span><span className={`font-semibold text-right ${lease.notarized ? "text-pine-600" : "text-brick-600"}`}>{lease.notarized ? lease.attestationNo : "not attested"}</span>
            <span className="text-stone-500">Stamp duty</span><span className={`font-semibold text-right ${lease.stampDutyPaid ? "text-pine-600" : "text-brick-600"}`}>{lease.stampDutyPaid ? "paid" : "pending"}</span>
            {type === "default" && (<>
              <span className="text-stone-500">Arrears on ledger</span>
              <span className={`font-mono font-bold text-right ${arrears > 0 ? "text-brick-600" : "text-pine-600"}`}>{lkr(arrears)}</span>
            </>)}
          </div>
        )}

        {type === "default" && arrears === 0 && (
          <p className="flex items-start gap-2 rounded-lg bg-gold-100 border border-gold-300 text-gold-600 text-[12px] font-medium px-3 py-2.5">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" /> This tenant has no outstanding balance on the live ledger. A default notice without arrears is likely to fail under the Act.
          </p>
        )}
        {lease && !lease.notarized && (
          <p className="flex items-start gap-2 rounded-lg bg-brick-100 border border-brick-200 text-brick-600 text-[12px] font-medium px-3 py-2.5">
            <Scale size={14} className="mt-0.5 shrink-0" /> This lease is not attested — streamlined recovery under the Act may be unavailable. Prioritize execution of an attested deed.
          </p>
        )}

        <div className="grid grid-cols-1 gap-3">
          <div>
            <label className="label">Date of service</label>
            <input type="date" className="input font-mono" value={servedOn} onChange={(e) => setServedOn(e.target.value)} />
          </div>
          <div>
            <label className="label">Served by (agent)</label>
            <input className="input" value={servedBy} onChange={(e) => setServedBy(e.target.value)} />
          </div>
          <div>
            <label className="label">Agent address for replies</label>
            <input className="input" value={serverAddress} onChange={(e) => setServerAddress(e.target.value)} />
          </div>
        </div>

        {err && <p className="rounded-lg bg-brick-100 border border-brick-200 text-brick-600 text-[12px] font-medium px-3 py-2">{err}</p>}

        <div className="flex gap-2 pt-1">
          <button className="btn btn-ghost flex-1" onClick={copyText} disabled={!doc}><Copy size={15} /> {copied ? "Copied" : "Copy text"}</button>
          <button className="btn btn-ghost flex-1" onClick={() => { if (!doc) return setErr("Complete the form to generate the notice."); setPrinting(true); }}><Printer size={15} /> Print</button>
          <button className="btn btn-primary flex-1" onClick={() => { if (!doc) return setErr("Complete the form to generate the notice."); log(); }}><ScrollText size={15} /> Log notice</button>
        </div>
      </motion.div>

      {/* legal paper preview */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 }} className="col-span-12 lg:col-span-7">
        {!doc ? (
          <div className="card p-10 text-center">
            <Scale size={28} className="mx-auto text-stone-300" />
            <p className="text-[13.5px] font-semibold text-ink-700 mt-3">No notice generated yet</p>
            <p className="text-[12px] text-stone-500 mt-1">Choose a type and a lease — the attested-lease particulars auto-fill.</p>
          </div>
        ) : (
          <div className="card overflow-hidden">
            <div className="px-5 py-3 border-b border-paper-200 bg-paper-50 flex items-center gap-2">
              <Chip className={type === "termination" ? tone.lagoon : tone.brick}>{type === "termination" ? "Termination · s.30-day" : "Default · demand"}</Chip>
              <span className="font-mono text-[11px] text-stone-400">preview — render on letterhead before service</span>
              <Chip className={tone.pine + " ml-auto"}>Lease Act No. 11 of 2023</Chip>
            </div>
            <div className="p-6 sm:p-9 bg-white" style={SERIF}>
              <p className="text-center text-[13px] tracking-wide text-stone-500 uppercase">By registered post A.R. / hand delivery</p>
              <h2 className="text-center font-bold text-[19px] tracking-wide mt-3 text-ink-950 underline underline-offset-4">{doc.title}</h2>
              <p className="text-center text-[12.5px] italic text-stone-600 mt-1">{doc.subtitle}</p>
              <div className="mt-5 text-[13.5px] leading-relaxed text-ink-900">
                {doc.to.map((l, i) => <p key={i} className={i === 0 ? "font-semibold" : ""}>{l}</p>)}
              </div>
              <div className="mt-5 space-y-4 text-[13.5px] leading-[1.75] text-ink-900 text-justify">
                {doc.lines.map((l) => (
                  <p key={l.no}><span className="font-bold">{l.no}.</span> {l.text}</p>
                ))}
              </div>
              <div className="mt-8 text-[13.5px] text-ink-900">
                {doc.closing.map((c, i) => (
                  <p key={i} className={i === doc.closing.length - 1 ? "mt-1" : i === 1 ? "mt-8 font-semibold" : ""}>{c}</p>
                ))}
                <div className="mt-10 grid grid-cols-2 gap-8">
                  <div><div className="border-t border-ink-900 pt-1 text-[12px] text-stone-600">Signature of agent / lessor</div></div>
                  <div><div className="border-t border-ink-900 pt-1 text-[12px] text-stone-600">Witness (for hand delivery)</div></div>
                </div>
              </div>
            </div>
          </div>
        )}
      </motion.div>

      {printing &&
        doc &&
        createPortal(
          <div className="print-sheet">
            <div className="p-6 bg-white" style={SERIF}>
            <p className="text-center text-[12px] tracking-wide text-stone-500 uppercase">By registered post A.R. / hand delivery</p>
            <h2 className="text-center font-bold text-[18px] mt-3 underline underline-offset-4">{doc.title}</h2>
            <p className="text-center text-[12px] italic text-stone-600 mt-1">{doc.subtitle}</p>
            <div className="mt-5 text-[13px] leading-relaxed">{doc.to.map((l, i) => <p key={i}>{l}</p>)}</div>
            <div className="mt-5 space-y-4 text-[13px] leading-[1.7] text-justify">
              {doc.lines.map((l) => <p key={l.no}><span className="font-bold">{l.no}.</span> {l.text}</p>)}
            </div>
            <div className="mt-8 text-[13px]">
              {doc.closing.map((c, i) => <p key={i} className={i === 1 ? "mt-8 font-semibold" : ""}>{c}</p>)}
            </div>
          </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
