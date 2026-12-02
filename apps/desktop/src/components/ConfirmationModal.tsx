import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { useNovaStore } from "../store/useNovaStore";

export const ConfirmationModal: React.FC = () => {
  const { pendingConfirmation, setPendingConfirmation, confirmTask } =
    useNovaStore();

  return (
    <AnimatePresence>
      {pendingConfirmation && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="nova-confirm-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.18 }}
            className="w-full max-w-md rounded-2xl border border-amber-500/35 bg-[#0b1224] p-5 shadow-2xl"
          >
            <div className="flex items-center gap-2.5 text-amber-300">
              <ShieldAlert className="h-5 w-5" />
              <h3 id="nova-confirm-title" className="text-sm font-semibold">
                Confirmation Required: {pendingConfirmation.taskName}
              </h3>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-300">
              {pendingConfirmation.reason}
            </p>

            <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3 font-mono text-[11px] text-slate-400">
              <div className="mb-1 flex items-center gap-1.5 text-amber-300/90">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>Task ID: {pendingConfirmation.taskId}</span>
              </div>
              <pre className="overflow-x-auto whitespace-pre-wrap">
                {JSON.stringify(pendingConfirmation.parameters, null, 2)}
              </pre>
            </div>

            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingConfirmation(null)}
                className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  void confirmTask(
                    pendingConfirmation.messageId,
                    pendingConfirmation.taskId,
                    pendingConfirmation.parameters
                  )
                }
                className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-amber-400"
              >
                Confirm & Execute
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
