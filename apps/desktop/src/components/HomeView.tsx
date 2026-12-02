import React from "react";
import { Activity, ArrowRight, Cpu, HardDrive, Wifi, WifiOff } from "lucide-react";
import { useNovaStore } from "../store/useNovaStore";
import { NovaOrb } from "./NovaOrb";
import { QuickActionCenter } from "./QuickActionCenter";

export const HomeView: React.FC = () => {
  const {
    orbState,
    greeting,
    systemStatus,
    taskHistory,
    accentTheme,
    reducedMotion,
    animationIntensity,
    setActiveTab,
  } = useNovaStore();

  const resources = systemStatus?.resources;
  const recentTasks = taskHistory.slice(0, 4);

  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto pr-1">
      {/* Hero ORB + Telemetry */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="flex flex-col items-center justify-center rounded-2xl border border-cyan-500/15 bg-[#090f20]/90 p-5 text-center lg:col-span-2 sm:flex-row sm:text-left sm:gap-6">
          <NovaOrb
            state={orbState}
            size={156}
            accentTheme={accentTheme}
            reducedMotion={reducedMotion}
            intensity={animationIntensity}
          />
          <div className="mt-3 sm:mt-0">
            <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-cyan-400">
              Non-Obsolete Virtual Assistant
            </div>
            <h1 className="mt-1 text-lg font-semibold text-slate-100">
              {greeting}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Instruct NOVA using natural language in the Assistant view, or
              trigger any registered V1 operation directly below.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2.5 sm:justify-start">
              <button
                type="button"
                onClick={() => setActiveTab("assistant")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400"
              >
                Open Assistant
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("testing")}
                className="rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-cyan-500/40"
              >
                Run Diagnostics
              </button>
            </div>
          </div>
        </div>

        {/* Live Telemetry Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#090f20]/90 p-4 text-xs">
          <div className="font-semibold uppercase tracking-[0.14em] text-slate-400">
            System Status
          </div>
          <div className="my-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-slate-400">
                <Cpu className="h-3.5 w-3.5 text-cyan-400" /> CPU Load
              </span>
              <span className="font-mono text-slate-100">
                {resources ? `${resources.cpu_percent}%` : "--"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-slate-400">
                <Activity className="h-3.5 w-3.5 text-blue-400" /> Memory
              </span>
              <span className="font-mono text-slate-100">
                {resources
                  ? `${resources.ram_used_gb}/${resources.ram_total_gb} GB`
                  : "--"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-slate-400">
                <HardDrive className="h-3.5 w-3.5 text-emerald-400" /> Disk Free
              </span>
              <span className="font-mono text-slate-100">
                {resources ? `${resources.disk_free_gb} GB` : "--"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-slate-400">
                {resources?.internet_connected ? (
                  <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <WifiOff className="h-3.5 w-3.5 text-rose-400" />
                )}
                Network
              </span>
              <span className="text-slate-200">
                {resources
                  ? resources.internet_connected
                    ? "Connected"
                    : "Offline"
                  : "--"}
              </span>
            </div>
          </div>
          <div className="truncate font-mono text-[10px] text-slate-500">
            {resources?.os_info ?? "Windows 11"}
          </div>
        </div>
      </div>

      {/* Quick Action Center */}
      <QuickActionCenter />

      {/* Recent Activity */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#090f20]/80 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
            Recent Activity
          </h2>
          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className="text-xs text-cyan-400 hover:text-cyan-300"
          >
            View all history
          </button>
        </div>

        {recentTasks.length === 0 ? (
          <p className="text-xs text-slate-500">
            No tasks executed yet. Use a Quick Action above or chat with NOVA.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {recentTasks.map((item) => (
              <div
                key={item.execution_id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-950/60 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-slate-200">
                    {item.task_name}
                  </div>
                  <div className="truncate text-[11px] text-slate-500">
                    {item.message}
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                    item.status === "completed"
                      ? "bg-emerald-500/15 text-emerald-300"
                      : item.status === "waiting_for_confirmation"
                      ? "bg-amber-500/15 text-amber-300"
                      : "bg-rose-500/15 text-rose-300"
                  }`}
                >
                  {item.status.replace(/_/g, " ")}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
