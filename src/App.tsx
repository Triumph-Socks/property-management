import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Shell, LogoMark } from "./components/Shell";
import { InvoiceDrawer } from "./components/InvoiceBits";
import { Toasts } from "./components/ui";
import { useStore } from "./store";
import Dashboard from "./views/Dashboard";
import Properties from "./views/Properties";
import Tenants from "./views/Tenants";
import Invoices from "./views/Invoices";
import Maintenance from "./views/Maintenance";
import Owners from "./views/Owners";
import Notices from "./views/Notices";
import Blueprint from "./views/Blueprint";

function BootSplash({ done }: { done: boolean }) {
  return (
    <AnimatePresence>
      {!done && (
        <motion.div
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45 }}
          className="fixed inset-0 z-[100] bg-ink-950 bg-rail flex flex-col items-center justify-center"
        >
          <motion.div
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-center"
          >
            <LogoMark size={56} />
            <p className="font-display font-extrabold text-[22px] text-paper-50 tracking-tight mt-4">
              LankaRent <span className="text-gold-400">OS</span>
            </p>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#7E9588] mt-1">tenancy operations · Sri Lanka</p>
          </motion.div>
          <div className="mt-8 w-[200px] h-[3px] rounded-full bg-white/10 overflow-hidden">
            <motion.div
              className="h-full bg-gold-400 rounded-full"
              initial={{ width: "0%" }}
              animate={{ width: "100%" }}
              transition={{ duration: 1, ease: "easeInOut" }}
            />
          </div>
          <p className="font-mono text-[10px] text-[#5c7a6a] mt-3">loading ledger · CEB slabs · lease vault</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const VIEWS: Record<string, React.ComponentType> = {
  dashboard: Dashboard,
  properties: Properties,
  tenants: Tenants,
  invoices: Invoices,
  maintenance: Maintenance,
  owners: Owners,
  notices: Notices,
  blueprint: Blueprint,
};

export default function App() {
  const view = useStore((s) => s.nav.view);
  const driftFx = useStore((s) => s.driftFx);
  const [booted, setBooted] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setBooted(true), 1100);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const iv = setInterval(driftFx, 6000);
    return () => clearInterval(iv);
  }, [driftFx]);

  const View = VIEWS[view] ?? Dashboard;

  return (
    <>
      <BootSplash done={booted} />
      <Shell>
        <AnimatePresence mode="wait">
          <motion.div
            key={view}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            <View />
          </motion.div>
        </AnimatePresence>
      </Shell>
      <InvoiceDrawer />
      <Toasts />
    </>
  );
}
