import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  Activity, Invoice, Nav, PayMethod, Payment, SmsEntry, Ticket, TicketStatus, Toast,
} from "./lib/types";
import { buildSeed, type SeedData } from "./lib/seed";
import { outstandingOf } from "./lib/calc";
import { monthLabel } from "./lib/money";
import { makeSmsEntry, receiptBody, reminderBody } from "./lib/sms";

interface StoreState extends SeedData {
  nav: Nav;
  toasts: Toast[];
  go: (view: Nav["view"], patch?: Partial<Nav>) => void;
  toast: (text: string, tone?: Toast["tone"]) => void;
  dismissToast: (id: number) => void;
  recordPayment: (invoiceId: string, amount: number, method: PayMethod, ref?: string) => void;
  sendReminder: (invoiceId: string) => void;
  markSent: (invoiceId: string) => void;
  setTicketStatus: (id: string, status: TicketStatus) => void;
  assignVendor: (id: string, vendorId: string, estimate: number) => void;
  completeTicket: (id: string, actual: number) => void;
  addTicket: (t: Omit<Ticket, "id" | "code" | "status" | "raisedOn" | "photos">) => void;
  logNotice: (text: string) => void;
  driftFx: () => void;
}

let toastSeq = 0;
let actSeq = 0;
const act = (icon: Activity["icon"], text: string): Activity => ({
  id: `ac-live-${Date.now()}-${++actSeq}`,
  at: new Date().toISOString(),
  icon,
  text,
});

const seed = buildSeed();

export const useStore = create<StoreState>()(
  persist(
    (set, get) => ({
      ...seed,
      nav: { view: "dashboard", invoiceId: null, tenantId: null, noticeTenantId: null, invoiceFilter: "all" },
      toasts: [],

      go: (view, patch) =>
        set((s) => ({ nav: { ...s.nav, view, invoiceId: null, tenantId: null, noticeTenantId: null, ...patch } })),

      toast: (text, tone = "ok") => {
        const id = ++toastSeq;
        set((s) => ({ toasts: [...s.toasts, { id, text, tone }] }));
        setTimeout(() => get().dismissToast(id), 4200);
      },

      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      recordPayment: (invoiceId, amount, method, ref) => {
        const s = get();
        const inv = s.invoices.find((i) => i.id === invoiceId);
        if (!inv) return;
        const outstanding = outstandingOf(inv, s.payments);
        const paid = Math.min(amount, outstanding);
        if (paid <= 0) return;
        const unit = s.units.find((u) => u.id === inv.unitId);
        const tenant = s.tenants.find((t) => t.id === inv.tenantId);
        const receiptNo = `RCP-${5300 + s.payments.length}`;
        const payment: Payment = {
          id: `pay-live-${Date.now()}`,
          receiptNo,
          invoiceId,
          amount: paid,
          method,
          ref: ref || undefined,
          paidOn: new Date().toISOString(),
        };
        const methodLabel =
          method === "bank_transfer" ? "bank transfer" : method === "slips" ? "SLIPS slip" : method === "cash" ? "cash" : "card";
        const sms: SmsEntry =
          tenant && unit
            ? makeSmsEntry({
                channel: "Dialog BizCRM",
                kind: "receipt",
                to: tenant.name,
                phone: tenant.phone,
                body: receiptBody(receiptNo, unit.label, monthLabel(inv.period), paid, methodLabel),
              })
            : ({} as SmsEntry);
        set((st) => ({
          payments: [...st.payments, payment],
          invoices: st.invoices.map((i) =>
            i.id === invoiceId ? { ...i, status: paid >= outstanding ? "paid" : "partial" } : i,
          ),
          sms: sms.id ? [sms, ...st.sms] : st.sms,
          activity: [act("payment", `${receiptNo} · Rs ${paid.toLocaleString()} received via ${methodLabel} for ${unit?.label ?? inv.unitId}`), ...st.activity],
        }));
        get().toast(`${receiptNo} issued — ${methodLabel} of Rs ${paid.toLocaleString()} recorded & SMS receipt sent`, "ok");
      },

      sendReminder: (invoiceId) => {
        const s = get();
        const inv = s.invoices.find((i) => i.id === invoiceId);
        const unit = inv && s.units.find((u) => u.id === inv.unitId);
        const tenant = inv && s.tenants.find((t) => t.id === inv.tenantId);
        if (!inv || !unit || !tenant) return;
        const entry = makeSmsEntry({
          channel: "Dialog BizCRM",
          kind: "reminder",
          to: tenant.name,
          phone: tenant.phone,
          body: reminderBody(tenant.name, unit.label, inv.total, inv.dueOn),
        });
        set((st) => ({
          sms: [entry, ...st.sms],
          activity: [act("sms", `Reminder sent to ${tenant.name} (${unit.label}) via Dialog BizCRM`), ...st.activity],
        }));
        get().toast(`SMS reminder dispatched to ${tenant.phone} via Dialog BizCRM`, "ok");
      },

      markSent: (invoiceId) => {
        set((st) => ({
          invoices: st.invoices.map((i) => (i.id === invoiceId ? { ...i, status: "sent" as Invoice["status"] } : i)),
        }));
        const inv = get().invoices.find((i) => i.id === invoiceId);
        const tenant = inv && get().tenants.find((t) => t.id === inv.tenantId);
        const unit = inv && get().units.find((u) => u.id === inv.unitId);
        if (inv && tenant && unit) {
          const entry = makeSmsEntry({
            channel: "Mobitel SMS",
            kind: "notice",
            to: tenant.name,
            phone: tenant.phone,
            body: `Your invoice ${inv.number} for ${unit.label} (${monthLabel(inv.period)}) totalling Rs ${inv.total.toLocaleString()} has been issued. Due date: 5th. — LankaRent OS`,
          });
          set((st) => ({ sms: [entry, ...st.sms], activity: [act("sms", `Invoice ${inv.number} issued to ${tenant.name} — SMS sent via Mobitel`), ...st.activity] }));
        }
        get().toast("Invoice issued to tenant — SMS notification sent", "ok");
      },

      setTicketStatus: (id, status) => {
        set((st) => ({ tickets: st.tickets.map((t) => (t.id === id ? { ...t, status } : t)) }));
        const t = get().tickets.find((x) => x.id === id);
        if (t) get().toast(`${t.code} moved to “${status.replace("_", " ")}”`, "ok");
      },

      assignVendor: (id, vendorId, estimate) => {
        const v = get().vendors.find((x) => x.id === vendorId);
        set((st) => ({
          tickets: st.tickets.map((t) => (t.id === id ? { ...t, vendorId, estimate, status: "assigned" as TicketStatus } : t)),
        }));
        const t = get().tickets.find((x) => x.id === id);
        if (t && v) {
          set((st) => ({
            activity: [act("ticket", `${t.code} assigned to ${v.name} — estimate Rs ${estimate.toLocaleString()}`), ...st.activity],
          }));
          get().toast(`${t.code} assigned to ${v.name}`, "ok");
        }
      },

      completeTicket: (id, actual) => {
        set((st) => ({ tickets: st.tickets.map((t) => (t.id === id ? { ...t, actual, status: "done" as TicketStatus } : t)) }));
        const t = get().tickets.find((x) => x.id === id);
        if (t) {
          set((st) => ({
            activity: [act("ticket", `${t.code} completed — actual Rs ${actual.toLocaleString()} (auto-deducted from owner payout)`), ...st.activity],
          }));
          get().toast(`${t.code} closed — Rs ${actual.toLocaleString()} will be deducted from the owner payout`, "ok");
        }
      },

      addTicket: (t) => {
        const id = `tk-live-${Date.now()}`;
        const code = `MT-${1043 + get().tickets.length}`;
        const ticket: Ticket = { ...t, id, code, status: "open", raisedOn: new Date().toISOString(), photos: 0 };
        set((st) => ({
          tickets: [ticket, ...st.tickets],
          activity: [act("ticket", `${code} logged — ${t.title}`), ...st.activity],
        }));
        get().toast(`${code} logged and queued for triage`, "ok");
      },

      logNotice: (text) => {
        set((st) => ({ activity: [act("notice", text), ...st.activity] }));
      },

      driftFx: () =>
        set((s) => {
          const drift = (Math.random() - 0.5) * 0.42;
          const fx = Math.min(326.4, Math.max(323.4, Math.round((s.fx + drift) * 100) / 100));
          return { fx, fxHistory: [...s.fxHistory.slice(1), fx] };
        }),
    }),
    {
      name: "lankarent-os-v1",
      partialize: (s) => {
        const { nav: _nav, toasts: _toasts, ...rest } = s;
        return rest as StoreState;
      },
    },
  ),
);
