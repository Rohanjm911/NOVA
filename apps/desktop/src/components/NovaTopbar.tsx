import React from "react";
import { RefreshCw, Settings, Sparkles } from "lucide-react";
import { useNovaStore } from "../store/useNovaStore";

export const NovaTopbar: React.FC = () => {
  const {
    backendOnline,
    systemStatus,
    orbState,
    setActiveTab,
    refreshStatus,
  } = useNovaStore();

  const aiConnected = systemStatus?.ai_configured ?? false;
  const modelName = systemStatus?.selected_model ?? "Not selected";

  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-cyan-500/15 bg-[#070b19]/95 px-5 backdrop-blur-md">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-cyan-400" />
          <span className="text-sm font-semibold tracking-[0.22em] text-slate-100">
            NOVA
          </span>
        </div>
        <span className="hidden text-xs text-slate-500 sm:inline">
          Your Intelligence. Your Control.
        </span>
      </div>

      <div className="flex items-center gap-2.5 text-xs">
        {/* ORB State Pill */}
        <span className="hidden items-center gap-1.5 rounded-full border border-slate-700/70 bg-slate-900/70 px-2.5 py-1 font-mono text-[11px] text-slate-300 md:inline-flex">
          <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
          {orbState.toUpperCase()}
        </span>

        {/* AI Status */}
        <button
          type="button"
          onClick={() => setActiveTab("settings")}
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
            aiConnected
              ? "border-cyan-500/25 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20"
              : "border-amber-500/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
          }`}
          title={`Model: ${modelName}`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              aiConnected ? "bg-cyan-400" : "bg-amber-400"
            }`}
          />
          {aiConnected ? "AI Ready" : "AI Unconfigured"}
        </button>

        {/* Backend Status */}
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
            backendOnline
              ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-300"
              : "border-rose-500/30 bg-rose-500/10 text-rose-300"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              backendOnline ? "bg-emerald-400" : "bg-rose-400"
            }`}
          />
          {backendOnline ? "Online" : "Offline"}
        </span>

        <button
          type="button"
          onClick={() => void refreshStatus()}
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800/60 hover:text-cyan-300"
          title="Refresh system status"
          aria-label="Refresh system status"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("settings")}
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800/60 hover:text-cyan-300"
          title="Open Settings"
          aria-label="Open Settings"
        >
          <Settings className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
};
