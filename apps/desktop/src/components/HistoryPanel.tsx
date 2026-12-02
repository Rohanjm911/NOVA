import React, { useMemo, useState } from "react";
import { Clock, Search, Trash2 } from "lucide-react";
import { useNovaStore } from "../store/useNovaStore";

export const HistoryPanel: React.FC = () => {
  const { taskHistory, clearTaskHistory } = useNovaStore();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return taskHistory.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.task_name.toLowerCase().includes(q) ||
        item.task_id.toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q)
      );
    });
  }, [taskHistory, query, statusFilter]);

  return (
    <div className="flex h-full flex-col rounded-2xl border border-cyan-500/15 bg-[#090f20]/90 p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-cyan-400" />
          <h2 className="text-sm font-semibold text-slate-100">Task History</h2>
          <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
            {filtered.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tasks..."
              className="rounded-lg border border-slate-700/80 bg-slate-950/75 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder-slate-500"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-700/80 bg-slate-950/75 px-2.5 py-1.5 text-xs text-slate-200"
            aria-label="Filter by task status"
          >
            <option value="all">All statuses</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
            <option value="waiting_for_confirmation">Awaiting confirmation</option>
          </select>

          <button
            type="button"
            onClick={() => void clearTaskHistory()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700/70 px-2.5 py-1.5 text-xs text-slate-300 transition hover:border-rose-500/40 hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
        {filtered.length === 0 ? (
          <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-800 text-xs text-slate-500">
            No matching task executions found.
          </div>
        ) : (
          filtered.map((item) => {
            const durationMs = item.completed_at
              ? Math.max(
                  0,
                  new Date(item.completed_at).getTime() -
                    new Date(item.started_at).getTime()
                )
              : null;

            return (
              <div
                key={item.execution_id}
                className="rounded-xl border border-slate-800 bg-[#0e162b]/80 p-3.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-100">
                      {item.task_name}
                    </span>
                    <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
                      {item.category}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {durationMs !== null && (
                      <span className="font-mono text-[11px] text-slate-500">
                        {durationMs} ms
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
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
                </div>

                <p className="mt-1.5 text-slate-300">{item.message}</p>
                {item.error && (
                  <p className="mt-1 font-mono text-[11px] text-rose-300">
                    Error: {item.error}
                  </p>
                )}

                <div className="mt-2 flex items-center justify-between text-[10px] text-slate-500">
                  <span className="font-mono">{item.task_id}</span>
                  <span>{new Date(item.started_at).toLocaleString()}</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
