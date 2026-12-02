import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { useNovaStore } from "../store/useNovaStore";

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useNovaStore();

  return (
    <div
      className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-80 flex-col gap-2"
      aria-live="polite"
    >
      <AnimatePresence>
        {toasts.map((toast) => {
          const styles =
            toast.type === "success"
              ? "border-emerald-500/35 bg-[#091a16]/95 text-emerald-100"
              : toast.type === "error"
              ? "border-rose-500/35 bg-[#1b0b11]/95 text-rose-100"
              : toast.type === "warning"
              ? "border-amber-500/35 bg-[#1b1509]/95 text-amber-100"
              : "border-cyan-500/30 bg-[#0a1328]/95 text-slate-100";

          const Icon =
            toast.type === "success"
              ? CheckCircle2
              : toast.type === "error"
              ? XCircle
              : toast.type === "warning"
              ? AlertTriangle
              : Info;

          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border p-3 text-xs shadow-xl backdrop-blur-md ${styles}`}
            >
              <Icon className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{toast.title}</div>
                <div className="mt-0.5 break-words opacity-85">
                  {toast.message}
                </div>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="rounded p-0.5 opacity-60 transition hover:opacity-100"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
