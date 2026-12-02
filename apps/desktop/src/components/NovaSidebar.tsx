import React from "react";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  FlaskConical,
  Home,
  Info,
  ListChecks,
  MessageSquare,
  Settings,
} from "lucide-react";
import { type ActiveTab, useNovaStore } from "../store/useNovaStore";

const NAV_ITEMS: { id: ActiveTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "assistant", label: "Assistant", icon: MessageSquare },
  { id: "tasks", label: "Tasks", icon: ListChecks },
  { id: "history", label: "History", icon: Clock },
  { id: "testing", label: "Testing", icon: FlaskConical },
  { id: "settings", label: "Settings", icon: Settings },
  { id: "about", label: "About NOVA", icon: Info },
];

export const NovaSidebar: React.FC = () => {
  const { activeTab, setActiveTab, sidebarCollapsed, toggleSidebar } =
    useNovaStore();

  return (
    <motion.aside
      animate={{ width: sidebarCollapsed ? 68 : 220 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="flex shrink-0 flex-col border-r border-cyan-500/15 bg-[#080d1d]/95 py-4"
    >
      <div className="mb-3 flex items-center justify-end px-3">
        <button
          type="button"
          onClick={toggleSidebar}
          className="rounded-lg border border-slate-800 bg-slate-900/60 p-1.5 text-slate-400 transition hover:border-cyan-500/30 hover:text-cyan-300"
          title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {sidebarCollapsed ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <ChevronLeft className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      <nav className="flex-1 space-y-1 px-2.5" aria-label="Main Navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              title={sidebarCollapsed ? item.label : undefined}
              className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                active
                  ? "bg-cyan-500/12 text-cyan-100"
                  : "text-slate-400 hover:bg-slate-800/50 hover:text-slate-200"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="nova-nav-indicator"
                  className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-cyan-400"
                />
              )}
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active
                    ? "text-cyan-400"
                    : "text-slate-400 group-hover:text-slate-200"
                }`}
              />
              {!sidebarCollapsed && (
                <span className="truncate">{item.label}</span>
              )}
            </button>
          );
        })}
      </nav>

      {!sidebarCollapsed && (
        <div className="mx-3 mt-auto rounded-xl border border-slate-800/80 bg-slate-950/60 px-3 py-2.5 text-[11px] text-slate-400">
          <div className="font-medium text-slate-300">NOVA V1.0</div>
          <div className="mt-0.5 text-[10px] text-slate-500">
            Task-Based Assistant
          </div>
        </div>
      )}
    </motion.aside>
  );
};
