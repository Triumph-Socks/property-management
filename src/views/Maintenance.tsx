import { useState } from "react";
import { motion } from "framer-motion";
import { Plus, Camera, Timer, BadgeCheck, Wrench, ClipboardCheck, PlayCircle } from "lucide-react";
import { useStore } from "../store";
import { lkr, timeAgo } from "../lib/money";
import { Chip, Empty, Modal, PRIORITY_META, Stars, TICKET_STATUS_META, tone } from "../components/ui";
import type { Ticket, TicketPriority } from "../lib/types";

const CATEGORIES = ["Plumbing", "Roof leak", "Power trip", "Water pump", "A/C service", "Painting", "Gutters", "Security / access"];
const SLA_BY_PRIORITY: Record<TicketPriority, number> = { critical: 4, high: 24, medium: 72, low: 168 };

function slaLeft(t: Ticket): { hrs: number; breached: boolean } {
  const hrs = t.slaHours - (Date.now() - new Date(t.raisedOn).getTime()) / 3_600_000;
  return { hrs, breached: hrs < 0 && t.status !== "done" };
}

export default function Maintenance() {
  const { tickets, units, vendors, tenants } = useStore();
  const { setTicketStatus, assignVendor, completeTicket, addTicket } = useStore();
  const [statusFilter, setStatusFilter] = useState<"all" | Ticket["status"]>("all");
  const [assigning, setAssigning] = useState<Ticket | null>(null);
  const [completing, setCompleting] = useState<Ticket | null>(null);
  const [logging, setLogging] = useState(false);

  const list = tickets
    .filter((t) => statusFilter === "all" || t.status === statusFilter)
    .sort((a, b) => PRIORITY_META[a.priority].rank - PRIORITY_META[b.priority].rank || b.raisedOn.localeCompare(a.raisedOn));

  const open = tickets.filter((t) => t.status !== "done");
  const spend = tickets.filter((t) => t.actual).reduce((s, t) => s + (t.actual ?? 0), 0);
  const est = tickets.filter((t) => t.estimate).reduce((s, t) => s + (t.estimate ?? 0), 0);
  const breached = open.filter((t) => slaLeft(t).breached).length;

  const unitLabel = (id: string) => units.find((u) => u.id === id)?.label ?? id;
  const tenantName = (unitId: string) => {
    const u = units.find((x) => x.id === unitId);
    return u?.tenantId ? tenants.find((t) => t.id === u.tenantId)?.name : undefined;
  };

  return (
    <div className="grid grid-cols-12 gap-4 items-start">
      <div className="col-span-12 xl:col-span-8 space-y-4">
        {/* stats + actions */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card p-4">
          <div className="flex flex-wrap items-center gap-x-7 gap-y-2">
            <div>
              <p className="eyebrow !text-[9.5px]">Open tickets</p>
              <p className="font-display font-extrabold text-[24px] text-ink-950 tabular leading-tight">{open.length}</p>
            </div>
            <div>
              <p className="eyebrow !text-[9.5px]">SLA breached</p>
              <p className={`font-display font-extrabold text-[24px] tabular leading-tight ${breached ? "text-brick-600" : "text-pine-600"}`}>{breached}</p>
            </div>
            <div>
              <p className="eyebrow !text-[9.5px]">Estimate book</p>
              <p className="font-mono font-bold text-[15px] text-ink-900 tabular pt-1">{lkr(est)}</p>
            </div>
            <div>
              <p className="eyebrow !text-[9.5px]">Spend (deducted)</p>
              <p className="font-mono font-bold text-[15px] text-ink-900 tabular pt-1">{lkr(spend)}</p>
            </div>
            <button className="btn btn-primary ml-auto" onClick={() => setLogging(true)}><Plus size={15} /> Log a ticket</button>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-4 pt-3.5 border-t border-paper-100">
            {(["all", "open", "assigned", "in_progress", "done"] as const).map((f) => (
              <button key={f} onClick={() => setStatusFilter(f)}
                className={`chip !h-8 !px-3 border transition-colors cursor-pointer ${statusFilter === f ? "bg-ink-900 text-paper-50 border-ink-900" : "bg-white text-ink-600 border-paper-300 hover:border-ink-400"}`}>
                {f === "all" ? "All" : TICKET_STATUS_META[f].label}
                <span className="font-mono opacity-60">{f === "all" ? tickets.length : tickets.filter((t) => t.status === f).length}</span>
              </button>
            ))}
          </div>
        </motion.div>

        {/* tickets */}
        <div className="space-y-3">
          {list.length === 0 && <div className="card"><Empty text="No tickets in this state" hint="Log a new ticket or switch the status filter." /></div>}
          {list.map((t, idx) => {
            const vendor = vendors.find((v) => v.id === t.vendorId);
            const sla = slaLeft(t);
            const saving = t.actual != null && t.estimate != null ? t.estimate - t.actual : null;
            return (
              <motion.article key={t.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.04 }}
                className="card p-4 sm:p-5 hover:shadow-lift transition-shadow">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${PRIORITY_META[t.priority].dot}`} />
                  <span className="font-mono text-[11.5px] font-semibold text-stone-500">{t.code}</span>
                  <Chip className={PRIORITY_META[t.priority].chip}>{PRIORITY_META[t.priority].label}</Chip>
                  <Chip className={TICKET_STATUS_META[t.status].chip}>{TICKET_STATUS_META[t.status].label}</Chip>
                  {t.status !== "done" && (
                    <Chip className={sla.breached ? tone.brick : tone.ink}>
                      <Timer size={10} /> {sla.breached ? `SLA breached ${Math.abs(Math.round(sla.hrs))}h ago` : `SLA ${Math.round(sla.hrs)}h left`}
                    </Chip>
                  )}
                  {t.photos > 0 && <span className="chip bg-paper-100 text-stone-500"><Camera size={10} /> {t.photos}</span>}
                  <span className="ml-auto font-mono text-[10.5px] text-stone-400">raised {timeAgo(t.raisedOn)} · {unitLabel(t.unitId)}{tenantName(t.unitId) ? ` · ${tenantName(t.unitId)}` : ""}</span>
                </div>
                <h3 className="font-display font-bold text-[15.5px] text-ink-950 mt-2.5">{t.category}: {t.title}</h3>
                <p className="text-[12.5px] text-stone-600 mt-1 leading-relaxed max-w-[640px]">{t.detail}</p>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-3.5 pt-3.5 border-t border-paper-100">
                  {vendor && (
                    <span className="flex items-center gap-2 text-[12px] text-ink-800"><Wrench size={12} className="text-ink-400" /> {vendor.name}</span>
                  )}
                  {t.estimate != null && <span className="font-mono text-[11.5px] text-stone-500">est {lkr(t.estimate)}</span>}
                  {t.actual != null && <span className="font-mono text-[11.5px] font-semibold text-ink-900">actual {lkr(t.actual)}</span>}
                  {saving != null && saving !== 0 && (
                    <Chip className={saving > 0 ? tone.pine : tone.brick}><ClipboardCheck size={10} /> {saving > 0 ? `saved ${lkr(saving)}` : `overrun ${lkr(-saving)}`}</Chip>
                  )}
                  <div className="ml-auto flex gap-2">
                    {t.status === "open" && <button className="btn btn-ghost !h-8" onClick={() => setAssigning(t)}>Assign vendor</button>}
                    {t.status === "assigned" && <button className="btn btn-ghost !h-8" onClick={() => setTicketStatus(t.id, "in_progress")}><PlayCircle size={14} /> Start work</button>}
                    {t.status === "in_progress" && <button className="btn btn-primary !h-8" onClick={() => setCompleting(t)}>Complete & record cost</button>}
                    {t.status === "done" && <button className="btn btn-quiet !h-8" onClick={() => setTicketStatus(t.id, "open")}>Reopen</button>}
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>

      {/* vendor rail */}
      <motion.aside initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} className="col-span-12 xl:col-span-4 card overflow-hidden">
        <div className="px-5 pt-4 pb-3 border-b border-paper-100 flex items-center justify-between">
          <h3 className="font-display font-bold text-[15px] text-ink-950">Vendor panel</h3>
          <Chip className={tone.ink}>{vendors.length} vetted</Chip>
        </div>
        <ul className="divide-y divide-paper-100">
          {vendors.map((v) => {
            const active = tickets.filter((t) => t.vendorId === v.id && t.status !== "done").length;
            return (
              <li key={v.id} className="px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <span className="h-8 w-8 rounded-lg bg-ink-900 text-gold-400 font-display font-bold text-[11.5px] flex items-center justify-center">
                    {v.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-ink-900 truncate">{v.name}</p>
                    <p className="font-mono text-[10.5px] text-stone-500">{v.trade}</p>
                  </div>
                  {v.verified && <BadgeCheck size={14} className="text-pine-500 shrink-0 ml-auto" />}
                </div>
                <div className="flex items-center gap-3 mt-2">
                  <Stars value={v.rating} />
                  <span className="font-mono text-[10.5px] text-stone-400">{v.jobs} jobs</span>
                  {active > 0 && <Chip className={tone.lagoon + " ml-auto"}>{active} active</Chip>}
                </div>
              </li>
            );
          })}
        </ul>
        <p className="px-5 py-3.5 bg-paper-50 border-t border-paper-100 text-[10.5px] font-mono text-stone-400 leading-relaxed">
          Completed work orders are deducted from the owner's monthly payout automatically; estimates vs actuals feed the vendor scorecard.
        </p>
      </motion.aside>

      <AssignModal ticket={assigning} onClose={() => setAssigning(null)} onAssign={(vid, est) => { if (assigning) assignVendor(assigning.id, vid, est); setAssigning(null); }} />
      <CompleteModal ticket={completing} onClose={() => setCompleting(null)} onComplete={(actual) => { if (completing) completeTicket(completing.id, actual); setCompleting(null); }} />
      <LogTicketModal open={logging} onClose={() => setLogging(false)} onLog={(t) => { addTicket(t); setLogging(false); }} />
    </div>
  );
}

/* ---------------- modals ---------------- */

function AssignModal({ ticket, onClose, onAssign }: { ticket: Ticket | null; onClose: () => void; onAssign: (vendorId: string, estimate: number) => void }) {
  const vendors = useStore((s) => s.vendors);
  const [vid, setVid] = useState(vendors[0]?.id ?? "");
  const [est, setEst] = useState("25000");
  const [err, setErr] = useState("");
  return (
    <Modal open={!!ticket} onClose={onClose} title={`Assign vendor · ${ticket?.code ?? ""}`}>
      <div className="space-y-4">
        <div>
          <label className="label">Vendor</label>
          <select className="input" value={vid} onChange={(e) => setVid(e.target.value)}>
            {vendors.map((v) => <option key={v.id} value={v.id}>{v.name} — {v.trade}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Work order estimate (LKR)</label>
          <input className="input font-mono" type="number" value={est} onChange={(e) => setEst(e.target.value)} />
        </div>
        {err && <p className="rounded-lg bg-brick-100 border border-brick-200 text-brick-600 text-[12px] font-medium px-3 py-2">{err}</p>}
        <div className="flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={() => { const n = Number(est); if (!n || n <= 0) return setErr("Enter a valid estimate."); onAssign(vid, n); }}>Assign & issue work order</button>
        </div>
      </div>
    </Modal>
  );
}

function CompleteModal({ ticket, onClose, onComplete }: { ticket: Ticket | null; onClose: () => void; onComplete: (actual: number) => void }) {
  const [actual, setActual] = useState(String(ticket?.estimate ?? ""));
  const [err, setErr] = useState("");
  return (
    <Modal open={!!ticket} onClose={onClose} title={`Complete ${ticket?.code ?? ""}`}>
      <div className="space-y-4">
        <p className="text-[12.5px] text-stone-600">
          Estimate was <span className="font-mono font-semibold text-ink-900">{lkr(ticket?.estimate ?? 0)}</span>. The actual cost is deducted from the owner's next payout and stored on the work order.
        </p>
        <div>
          <label className="label">Actual cost (LKR)</label>
          <input className="input font-mono" type="number" value={actual} onChange={(e) => setActual(e.target.value)} />
        </div>
        {err && <p className="rounded-lg bg-brick-100 border border-brick-200 text-brick-600 text-[12px] font-medium px-3 py-2">{err}</p>}
        <div className="flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={() => { const n = Number(actual); if (!n || n < 0) return setErr("Enter the invoiced amount."); onComplete(n); }}>Close ticket</button>
        </div>
      </div>
    </Modal>
  );
}

function LogTicketModal({ open, onClose, onLog }: { open: boolean; onClose: () => void; onLog: (t: Omit<Ticket, "id" | "code" | "status" | "raisedOn" | "photos">) => void }) {
  const units = useStore((s) => s.units);
  const [unitId, setUnitId] = useState(units[0]?.id ?? "");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [priority, setPriority] = useState<TicketPriority>("medium");
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [err, setErr] = useState("");
  const reset = () => { setTitle(""); setDetail(""); setErr(""); };
  return (
    <Modal open={open} onClose={() => { reset(); onClose(); }} title="Log a maintenance ticket">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Unit</label>
            <select className="input" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
              {units.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Category</label>
            <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="label">Priority (sets SLA)</label>
          <div className="flex gap-1.5">
            {(Object.keys(SLA_BY_PRIORITY) as TicketPriority[]).map((p) => (
              <button key={p} onClick={() => setPriority(p)}
                className={`chip !h-8 !px-3 border transition-colors cursor-pointer ${priority === p ? "bg-ink-900 text-paper-50 border-ink-900" : "bg-white text-ink-600 border-paper-300"}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${PRIORITY_META[p].dot}`} /> {PRIORITY_META[p].label} · {SLA_BY_PRIORITY[p]}h
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="label">Issue title</label>
          <input className="input" placeholder="e.g. Water pump not priming, W-01" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <label className="label">Detail for the technician</label>
          <textarea className="input !h-auto py-2 min-h-[70px]" placeholder="Access times, symptoms, photos taken…" value={detail} onChange={(e) => setDetail(e.target.value)} />
        </div>
        {err && <p className="rounded-lg bg-brick-100 border border-brick-200 text-brick-600 text-[12px] font-medium px-3 py-2">{err}</p>}
        <div className="flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={() => { reset(); onClose(); }}>Cancel</button>
          <button className="btn btn-primary" onClick={() => {
            if (title.trim().length < 6) return setErr("Give the technician a usable title (min 6 characters).");
            onLog({ unitId, category, title: title.trim(), detail: detail.trim() || "No extra detail provided.", priority, slaHours: SLA_BY_PRIORITY[priority] });
            reset();
          }}>Create ticket</button>
        </div>
      </div>
    </Modal>
  );
}
