import { motion, AnimatePresence } from "framer-motion";
import { useId, type ReactNode } from "react";
import { X, Star, Inbox } from "lucide-react";
import type { InvoiceStatus, TicketPriority, TicketStatus } from "../lib/types";
import { useStore } from "../store";

/* ---------------- tone map ---------------- */

export const tone = {
  pine: "bg-pine-100 text-pine-700",
  gold: "bg-gold-100 text-gold-600",
  brick: "bg-brick-100 text-brick-600",
  lagoon: "bg-lagoon-100 text-lagoon-600",
  ink: "bg-paper-100 text-ink-600",
};

export function statusTone(s: InvoiceStatus): string {
  switch (s) {
    case "paid": return tone.pine;
    case "partial": return tone.gold;
    case "overdue": return tone.brick;
    case "sent": return tone.lagoon;
    default: return tone.ink;
  }
}

export const PRIORITY_META: Record<TicketPriority, { label: string; dot: string; chip: string; rank: number }> = {
  critical: { label: "Critical", dot: "bg-brick-500", chip: tone.brick, rank: 0 },
  high: { label: "High", dot: "bg-gold-500", chip: tone.gold, rank: 1 },
  medium: { label: "Medium", dot: "bg-lagoon-500", chip: tone.lagoon, rank: 2 },
  low: { label: "Low", dot: "bg-ink-400", chip: tone.ink, rank: 3 },
};

export const TICKET_STATUS_META: Record<TicketStatus, { label: string; chip: string }> = {
  open: { label: "Open", chip: tone.gold },
  assigned: { label: "Assigned", chip: tone.lagoon },
  in_progress: { label: "In progress", chip: "bg-pine-100 text-pine-700" },
  done: { label: "Done", chip: tone.pine },
};

export function Chip({ className = "", children }: { className?: string; children: ReactNode }) {
  return <span className={`chip ${className}`}>{children}</span>;
}

/* ---------------- ring gauge ---------------- */

export function Ring({ pct, size = 128, stroke = 11, label }: { pct: number; size?: number; stroke?: number; label?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const color = pct >= 85 ? "var(--color-pine-500)" : pct >= 65 ? "var(--color-gold-500)" : "var(--color-brick-500)";
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-paper-200)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.min(pct, 100) / 100) }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{label}</div>
    </div>
  );
}

/* ---------------- sparkline ---------------- */

export function Spark({ data, height = 44, stroke = "var(--color-pine-500)", fill = true }: { data: number[]; height?: number; stroke?: string; fill?: boolean }) {
  const id = useId();
  const w = 160;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => [ (i / (data.length - 1)) * w, height - 4 - ((v - min) / span) * (height - 8) ]);
  const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const last = pts[pts.length - 1];
  return (
    <svg width="100%" height={height} viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" className="overflow-visible">
      {fill && (
        <>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
              <stop offset="100%" stopColor={stroke} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${d} L${w},${height} L0,${height} Z`} fill={`url(#${id})`} />
        </>
      )}
      <motion.path d={d} fill="none" stroke={stroke} strokeWidth={2} strokeLinecap="round"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1, ease: "easeOut" }} />
      <circle cx={last[0]} cy={last[1]} r={2.8} fill={stroke} />
    </svg>
  );
}

/* ---------------- bars ---------------- */

export function Bars({ data, labels, format, highlight = data.length - 2 }: { data: number[]; labels: string[]; format: (n: number) => string; highlight?: number }) {
  const max = Math.max(...data) || 1;
  return (
    <div className="flex items-end gap-2 h-full">
      {data.map((v, i) => (
        <div key={labels[i]} className="group flex-1 flex flex-col items-center gap-1.5 min-w-0">
          <span className="font-mono text-[10px] text-stone-500 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
            {format(v)}
          </span>
          <motion.div
            className={`w-full max-w-[38px] rounded-t-md ${i === highlight ? "bg-pine-600" : "bg-paper-300 group-hover:bg-pine-200"}`}
            initial={{ height: 0 }}
            animate={{ height: `${Math.max(6, (v / max) * 100)}%` }}
            transition={{ duration: 0.7, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
          />
          <span className={`text-[10.5px] font-mono ${i === highlight ? "text-ink-800 font-semibold" : "text-stone-400"}`}>{labels[i]}</span>
        </div>
      ))}
    </div>
  );
}

/* ---------------- stars ---------------- */

export function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={12} className={i <= Math.round(value) ? "fill-gold-400 text-gold-400" : "text-paper-300"} />
      ))}
      <span className="ml-1 font-mono text-[11px] text-stone-500">{value.toFixed(1)}</span>
    </span>
  );
}

/* ---------------- modal & drawer ---------------- */

export function Modal({ open, onClose, title, children, width = "max-w-lg" }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; width?: string }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-ink-950/50 backdrop-blur-[2px]" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={`relative w-full ${width} card shadow-deep overflow-hidden`}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-paper-200 bg-paper-50">
              <h3 className="font-display font-bold text-[15px] text-ink-900">{title}</h3>
              <button onClick={onClose} className="btn btn-quiet h-8 w-8 !px-0 rounded-md"><X size={16} /></button>
            </div>
            <div className="p-5">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Drawer({ open, onClose, children, width = "max-w-[560px]" }: { open: boolean; onClose: () => void; children: ReactNode; width?: string }) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60]">
          <motion.div className="absolute inset-0 bg-ink-950/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside
            initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 32, stiffness: 300 }}
            className={`absolute right-0 top-0 h-full w-full ${width} bg-paper-50 shadow-deep flex flex-col`}
          >
            {children}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

/* ---------------- empty state ---------------- */

export function Empty({ text, hint }: { text: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center">
      <span className="h-10 w-10 rounded-full bg-paper-100 flex items-center justify-center text-stone-400 mb-3"><Inbox size={18} /></span>
      <p className="text-[13px] font-semibold text-ink-700">{text}</p>
      {hint && <p className="text-[12px] text-stone-500 mt-1 max-w-[260px]">{hint}</p>}
    </div>
  );
}

/* ---------------- toasts ---------------- */

export function Toasts() {
  const toasts = useStore((s) => s.toasts);
  const dismiss = useStore((s) => s.dismissToast);
  return (
    <div className="fixed bottom-5 right-5 z-[90] flex flex-col gap-2 w-[min(360px,calc(100vw-40px))]">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.button
            key={t.id}
            onClick={() => dismiss(t.id)}
            layout
            initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 40 }}
            className={`text-left rounded-xl border px-4 py-3 shadow-lift text-[12.5px] font-medium leading-snug cursor-pointer ${
              t.tone === "ok" ? "bg-ink-900 text-paper-50 border-ink-700" : t.tone === "warn" ? "bg-gold-100 text-gold-600 border-gold-300" : "bg-brick-100 text-brick-600 border-brick-200"
            }`}
          >
            <span className={`inline-block h-1.5 w-1.5 rounded-full mr-2 align-middle ${t.tone === "ok" ? "bg-gold-400" : t.tone === "warn" ? "bg-gold-500" : "bg-brick-500"}`} />
            {t.text}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}

/* ---------------- entrance stagger ---------------- */

export const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
};

export const rise = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] as const } },
};
