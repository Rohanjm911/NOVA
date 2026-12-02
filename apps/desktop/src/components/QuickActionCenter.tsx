import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  AppWindow,
  Calculator,
  Cpu,
  FilePlus2,
  FolderOpen,
  FolderPlus,
  Globe,
  HardDrive,
  MemoryStick,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { useNovaStore } from "../store/useNovaStore";

interface QuickActionDef {
  id: string;
  label: string;
  category: "Applications" | "Files" | "Browser" | "System";
  taskId: string;
  icon: React.FC<{ className?: string }>;
  promptField?: {
    paramKey: string;
    label: string;
    placeholder: string;
    defaultParams?: Record<string, unknown>;
  };
  directParams?: Record<string, unknown>;
}

const QUICK_ACTIONS: QuickActionDef[] = [
  {
    id: "notepad",
    label: "Open Notepad",
    category: "Applications",
    taskId: "app.open_notepad",
    icon: AppWindow,
  },
  {
    id: "calculator",
    label: "Open Calculator",
    category: "Applications",
    taskId: "app.open_calculator",
    icon: Calculator,
  },
  {
    id: "explorer",
    label: "File Explorer",
    category: "Applications",
    taskId: "app.open_explorer",
    icon: FolderOpen,
  },
  {
    id: "edge",
    label: "Open Browser",
    category: "Applications",
    taskId: "app.open_edge",
    icon: Globe,
  },
  {
    id: "create-folder",
    label: "Create Folder",
    category: "Files",
    taskId: "file.create_folder",
    icon: FolderPlus,
    promptField: {
      paramKey: "folder_name",
      label: "Folder Name (created on Desktop)",
      placeholder: "e.g. NOVA Notes",
      defaultParams: { directory: "Desktop" },
    },
  },
  {
    id: "create-file",
    label: "Create Text File",
    category: "Files",
    taskId: "file.create_file",
    icon: FilePlus2,
    promptField: {
      paramKey: "filename",
      label: "File Name (created on Desktop)",
      placeholder: "e.g. notes.txt",
      defaultParams: { directory: "Desktop" },
    },
  },
  {
    id: "search-files",
    label: "Search Files",
    category: "Files",
    taskId: "file.search_files",
    icon: Search,
    promptField: {
      paramKey: "query",
      label: "Filename Search Query",
      placeholder: "e.g. report",
    },
  },
  {
    id: "google-search",
    label: "Google Search",
    category: "Browser",
    taskId: "browser.search_google",
    icon: Search,
    promptField: {
      paramKey: "query",
      label: "Google Search Query",
      placeholder: "e.g. Python 3.14 release",
    },
  },
  {
    id: "open-website",
    label: "Open Website",
    category: "Browser",
    taskId: "browser.navigate",
    icon: Globe,
    promptField: {
      paramKey: "url",
      label: "Website URL",
      placeholder: "e.g. github.com",
    },
  },
  {
    id: "summarize-page",
    label: "Summarize Webpage",
    category: "Browser",
    taskId: "browser.summarize_page",
    icon: Sparkles,
    promptField: {
      paramKey: "url",
      label: "Webpage URL to Summarize",
      placeholder: "e.g. https://www.python.org",
    },
  },
  {
    id: "ram-usage",
    label: "Check RAM Usage",
    category: "System",
    taskId: "system.status",
    icon: MemoryStick,
  },
  {
    id: "cpu-usage",
    label: "Check CPU Usage",
    category: "System",
    taskId: "system.status",
    icon: Cpu,
  },
  {
    id: "disk-space",
    label: "Check Disk Space",
    category: "System",
    taskId: "system.status",
    icon: HardDrive,
  },
];

export const QuickActionCenter: React.FC = () => {
  const { executeTask } = useNovaStore();
  const [activePrompt, setActivePrompt] = useState<QuickActionDef | null>(null);
  const [paramValue, setParamValue] = useState("");

  const handleActionClick = (action: QuickActionDef) => {
    if (action.promptField) {
      setActivePrompt(action);
      setParamValue("");
      return;
    }
    void executeTask(action.taskId, action.directParams ?? {});
  };

  const handlePromptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePrompt?.promptField || !paramValue.trim()) return;
    const { paramKey, defaultParams } = activePrompt.promptField;
    const target = activePrompt;
    setActivePrompt(null);
    await executeTask(target.taskId, {
      ...(defaultParams ?? {}),
      [paramKey]: paramValue.trim(),
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
          Quick Action Center
        </h2>
        <span className="text-[11px] text-slate-500">
          Executes registered V1 tasks
        </span>
      </div>

      {activePrompt?.promptField && (
        <form
          onSubmit={(e) => void handlePromptSubmit(e)}
          className="flex flex-wrap items-center gap-2 rounded-xl border border-cyan-500/30 bg-[#0b1328] p-3"
        >
          <span className="text-xs font-medium text-cyan-200">
            {activePrompt.promptField.label}:
          </span>
          <input
            type="text"
            autoFocus
            value={paramValue}
            onChange={(e) => setParamValue(e.target.value)}
            placeholder={activePrompt.promptField.placeholder}
            className="min-w-[180px] flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500"
          />
          <button
            type="submit"
            disabled={!paramValue.trim()}
            className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-40"
          >
            Execute
          </button>
          <button
            type="button"
            onClick={() => setActivePrompt(null)}
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-200"
            aria-label="Cancel quick action"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </form>
      )}

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <motion.button
              key={action.id}
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => handleActionClick(action)}
              className="flex items-center gap-2.5 rounded-xl border border-slate-800/90 bg-[#0b1224]/90 px-3 py-2.5 text-left transition hover:border-cyan-500/35 hover:bg-[#101a33]"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-400">
                <Icon className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-medium text-slate-200">
                  {action.label}
                </div>
                <div className="text-[10px] text-slate-500">
                  {action.category}
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};
