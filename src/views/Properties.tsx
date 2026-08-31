import { motion } from "framer-motion";
import { Building2, Store, Home, Warehouse, MapPin, Landmark } from "lucide-react";
import { useStore } from "../store";
import { lkr, lkrCompact } from "../lib/money";
import { Chip, tone, stagger, rise } from "../components/ui";
import type { PropertyType } from "../lib/types";

const TYPE_META: Record<PropertyType, { icon: React.ReactNode; label: string }> = {
  apartment: { icon: <Building2 size={15} />, label: "Apartment complex" },
  house: { icon: <Home size={15} />, label: "Detached house" },
  commercial: { icon: <Store size={15} />, label: "Commercial row" },
  annex: { icon: <Warehouse size={15} />, label: "Annex" },
};

export default function Properties() {
  const { properties, units, landlords, fx } = useStore();
  const go = useStore((s) => s.go);

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      {properties.map((p) => {
        const landlord = landlords.find((l) => l.id === p.landlordId)!;
        const pUnits = units.filter((u) => u.propertyId === p.id);
        const occ = pUnits.filter((u) => u.status === "occupied").length;
        const pct = Math.round((occ / pUnits.length) * 100);
        const roll = pUnits
          .filter((u) => u.status !== "vacant")
          .reduce((s, u) => s + (u.rentCurrency === "USD" ? u.monthlyRent * fx : u.monthlyRent), 0);
        const yieldPct = ((roll * 12) / p.valueLkr) * 100;

        return (
          <motion.article key={p.id} variants={rise} className="card overflow-hidden flex flex-col transition-shadow hover:shadow-lift">
            <div className="px-5 pt-5 pb-4 border-b border-paper-100 bg-gradient-to-br from-white to-paper-50">
              <div className="flex items-start gap-3">
                <span className="h-10 w-10 rounded-lg bg-ink-900 text-gold-400 flex items-center justify-center shrink-0">{TYPE_META[p.type].icon}</span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display font-bold text-[17px] text-ink-950 tracking-tight">{p.name}</h3>
                    {p.cmaRegistered && <Chip className={tone.lagoon}>CMA registered</Chip>}
                    {!landlord.resident && <Chip className={tone.gold}>NRSL owner · {landlord.city}</Chip>}
                  </div>
                  <p className="flex items-center gap-1 text-[12px] text-stone-500 mt-0.5"><MapPin size={11} /> {p.address}</p>
                </div>
                <span className="ml-auto text-right shrink-0">
                  <span className="block font-display font-extrabold text-[22px] text-ink-950 tabular leading-none">{pct}%</span>
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-stone-400">occupied</span>
                </span>
              </div>
              <div className="mt-3 flex gap-1 h-1.5 rounded-full overflow-hidden bg-paper-200">
                <motion.div className="bg-pine-500" initial={{ width: 0 }} whileInView={{ width: `${pct}%` }} viewport={{ once: true }} transition={{ duration: 0.8 }} />
              </div>
            </div>

            <div className="px-5 py-4 flex-1">
              <p className="eyebrow mb-2.5">Unit schedule</p>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {pUnits.map((u) => {
                  const tenant = u.tenantId ? useStore.getState().tenants.find((t) => t.id === u.tenantId) : undefined;
                  const clickable = !!u.tenantId;
                  return (
                    <button
                      key={u.id}
                      disabled={!clickable}
                      onClick={() => u.tenantId && go("tenants", { tenantId: u.tenantId })}
                      className={`group rounded-lg border px-2.5 py-2 text-left transition-all ${
                        u.status === "occupied"
                          ? "border-pine-200 bg-pine-100/50 hover:bg-pine-100 hover:border-pine-500/40 cursor-pointer"
                          : u.status === "notice"
                            ? "border-gold-300 bg-gold-100/60"
                            : "border-dashed border-paper-300 bg-paper-50 opacity-70"
                      }`}
                      title={tenant ? `${tenant.name} — open tenant file` : u.status}
                    >
                      <p className="font-mono font-bold text-[11.5px] text-ink-900">{u.label}</p>
                      <p className="text-[10px] text-stone-500 truncate">
                        {u.status === "occupied" ? (tenant?.name.split(" ")[0] ?? "Tenant") : u.status === "notice" ? "on notice" : "vacant"}
                      </p>
                      <p className="font-mono text-[10px] text-stone-400 tabular">{u.rentCurrency === "USD" ? `$${u.monthlyRent}` : lkrCompact(u.monthlyRent)}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-paper-100 bg-paper-50 flex flex-wrap items-center gap-x-6 gap-y-1.5">
              <span className="text-[11.5px] text-stone-500">Rent roll <span className="font-mono font-bold text-ink-900 tabular ml-1">{lkrCompact(roll)}/mo</span></span>
              <span className="text-[11.5px] text-stone-500">Gross yield <span className="font-mono font-bold text-ink-900 tabular ml-1">{yieldPct.toFixed(1)}%</span></span>
              <span className="text-[11.5px] text-stone-500">Asset value <span className="font-mono font-bold text-ink-900 tabular ml-1">{lkr(p.valueLkr)}</span></span>
              <span className="ml-auto flex items-center gap-1.5 text-[11px] font-mono text-stone-400"><Landmark size={11} /> {landlord.name}</span>
            </div>
          </motion.article>
        );
      })}
    </motion.div>
  );
}
