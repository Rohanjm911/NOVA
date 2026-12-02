import React, { useEffect } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { AlertCircle } from "lucide-react";
import { AboutPanel } from "./components/AboutPanel";
import { ChatPanel } from "./components/ChatPanel";
import { ConfirmationModal } from "./components/ConfirmationModal";
import { HistoryPanel } from "./components/HistoryPanel";
import { HomeView } from "./components/HomeView";
import { NovaSidebar } from "./components/NovaSidebar";
import { NovaTopbar } from "./components/NovaTopbar";
import { SettingsPanel } from "./components/SettingsPanel";
import { TasksPanel } from "./components/TasksPanel";
import { TestingPanel } from "./components/TestingPanel";
import { ToastContainer } from "./components/ToastContainer";
import { useNovaStore } from "./store/useNovaStore";

export const App: React.FC = () => {
  const { activeTab, errorBanner, reducedMotion, initialize, refreshStatus } =
    useNovaStore();

  useEffect(() => {
    void initialize();
    const timer = setInterval(() => {
      void refreshStatus();
    }, 15000);
    return () => clearInterval(timer);
  }, [initialize, refreshStatus]);

  return (
    <MotionConfig reducedMotion={reducedMotion ? "always" : "user"}>
      <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#050814] text-slate-100">
        <NovaTopbar />

        <div className="flex flex-1 overflow-hidden">
          <NovaSidebar />

          <main className="flex flex-1 flex-col overflow-hidden p-4 sm:p-5">
            {errorBanner && (
              <div className="mb-4 flex items-center justify-between rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-2.5 text-xs text-rose-200">
                <span className="inline-flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-rose-400" />
                  {errorBanner}
                </span>
                <button
                  type="button"
                  onClick={() => void initialize()}
                  className="rounded-lg bg-rose-500/20 px-2.5 py-1 font-medium text-rose-100 hover:bg-rose-500/30"
                >
                  Retry
                </button>
              </div>
            )}

            <div className="flex-1 overflow-hidden">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                  className="h-full"
                >
                  {activeTab === "home" && <HomeView />}
                  {activeTab === "assistant" && <ChatPanel />}
                  {activeTab === "tasks" && <TasksPanel />}
                  {activeTab === "history" && <HistoryPanel />}
                  {activeTab === "testing" && <TestingPanel />}
                  {activeTab === "settings" && <SettingsPanel />}
                  {activeTab === "about" && <AboutPanel />}
                </motion.div>
              </AnimatePresence>
            </div>
          </main>
        </div>

        <ToastContainer />
        <ConfirmationModal />
      </div>
    </MotionConfig>
  );
};

export default App;
