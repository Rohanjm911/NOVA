import React, { useState } from "react";
import { CheckCircle2, Clock, Play, ShieldCheck, XCircle } from "lucide-react";
import { useNovaStore } from "../store/useNovaStore";
import type { TaskCategory, TaskResult } from "../types/nova";

const LIFECYCLE_STEPS = [
  { key: "received", label: "Received" },
  { key: "understanding", label: "Understanding" },
  { key: "validating", label: "Validating" },
  { key: "waiting_for_confirmation", label: "Confirmation" },
  { key: "executing", label: "Executing" },
  { key: "verifying", label: "Verifying" },
  { key: "completed", label: "Completed" },
];

function getStepIndex(result: TaskResult | undefined): number {
  if (!result) return -1;
  if (result.status === "failed" || result.status === "cancelled") return 6;
  const idx = LIFECYCLE_STEPS.findIndex((s) => s.key === result.status);
  return idx >= 0 ? idx : 6;
}

export const TasksPanel: React.FC = () => {
  const { registeredTasks, taskHistory, executeTask } = useNovaStore();
  const [categoryFilter, setCategoryFilter] = useState<"all" | TaskCategory>(
    "all"
  );

  const filteredTasks =
    categoryFilter === "all"
      ? registeredTasks
      : registeredTasks.filter((t) => t.category === categoryFilter);

  const latestTask = taskHistory[0];
  const activeStepIdx = getStepIndex(latestTask);

  return (
    <div className="flex h-full flex-col gap-5 overflow-hidden">
      {/* Live / Latest Task Lifecycle Visualization */}
      <div className="rounded-2xl border border-cyan-500/15 bg-[#090f20]/90 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-cyan-400" />
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-300">
              Task Execution Lifecycle
            </h2>
          </div>
          {latestTask && (
            <span className="font-mono text-xs text-cyan-300">
              {latestTask.task_name} ({latestTask.status.replace(/_/g, " ")})
            </span>
          )}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {LIFECYCLE_STEPS.map((step, idx) => {
            const isFailed =
              latestTask &&
              (latestTask.status === "failed" ||
                latestTask.status === "cancelled") &&
              idx === 6;
            const isDone =
              latestTask &&
              activeStepIdx >= idx &&
              !(
                latestTask.status === "waiting_for_confirmation" && idx > 3
              ) &&
              !isFailed;
            return (
              <div
                key={step.key}
                className={`rounded-lg border px-2 py-2 text-center text-[10px] font-medium transition ${
                  isFailed
                    ? "border-rose-500/40 bg-rose-500/15 text-rose-200"
                    : isDone
                    ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-200"
                    : "border-slate-800 bg-slate-950/60 text-slate-500"
                }`}
              >
                {isFailed ? "Failed" : step.label}
              </div>
            );
          })}
        </div>

        {latestTask && (
          <div className="mt-2.5 flex items-center justify-between text-xs text-slate-400">
            <span className="truncate">{latestTask.message}</span>
            <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px]">
              {latestTask.status === "completed" ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              ) : latestTask.status === "failed" ? (
                <XCircle className="h-3.5 w-3.5 text-rose-400" />
              ) : null}
              {latestTask.completed_at
                ? `${Math.max(
                    0,
                    new Date(latestTask.completed_at).getTime() -
                      new Date(latestTask.started_at).getTime()
                  )} ms`
                : "Pending"}
            </span>
          </div>
        )}
      </div>

      {/* Registered Task Allowlist */}
      <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-cyan-500/15 bg-[#090f20]/90 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-semibold text-slate-100">
              Registered Task Allowlist
            </h2>
            <span className="rounded-full bg-cyan-500/10 px-2 py-0.5 font-mono text-[11px] text-cyan-300">
              {filteredTasks.length}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(["all", "application", "file", "browser", "system"] as const).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize transition ${
                    categoryFilter === cat
                      ? "bg-cyan-500/20 text-cyan-200"
                      : "bg-slate-900/70 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {cat}
                </button>
              )
            )}
          </div>
        </div>

        <div className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto pr-1 md:grid-cols-2">
          {filteredTasks.map((task) => (
            <div
              key={task.task_id}
              className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0e162b]/90 p-3.5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-medium text-slate-100">
                    {task.name}
                  </h3>
                  <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
                    {task.task_id}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {task.description}
                </p>
              </div>

              <div className="mt-3 flex items-center justify-between">
                <span className="rounded-full border border-slate-700/70 px-2 py-0.5 text-[10px] uppercase text-slate-400">
                  {task.category} · {task.risk_level} risk
                </span>
                {task.required_parameters.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => void executeTask(task.task_id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/15 px-2.5 py-1 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/25"
                  >
                    <Play className="h-3 w-3" />
                    Run
                  </button>
                ) : (
                  <span className="font-mono text-[10px] text-slate-500">
                    Params: {task.required_parameters.join(", ")}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
