import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  FlaskConical,
  Play,
  PlayCircle,
  Trash2,
  XCircle,
} from "lucide-react";
import { novaApi } from "../services/api";
import { useNovaStore } from "../store/useNovaStore";
import type { DiagnosticTestCase, DiagnosticTestResult } from "../types/nova";

export const TestingPanel: React.FC = () => {
  const { addToast } = useNovaStore();
  const [cases, setCases] = useState<DiagnosticTestCase[]>([]);
  const [history, setHistory] = useState<DiagnosticTestResult[]>([]);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [runningAll, setRunningAll] = useState(false);

  const loadData = async () => {
    try {
      const [c, h] = await Promise.all([
        novaApi.listDiagnosticCases(),
        novaApi.getDiagnosticHistory(),
      ]);
      setCases(c);
      setHistory(h);
    } catch {
      // Handled by global backend offline banner
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleRunOne = async (testId: string) => {
    setRunningId(testId);
    try {
      const res = await novaApi.runDiagnosticCase(testId);
      const h = await novaApi.getDiagnosticHistory();
      setHistory(h);
      addToast({
        type: res.passed ? "success" : "error",
        title: res.name,
        message: res.message,
      });
    } finally {
      setRunningId(null);
    }
  };

  const handleRunAll = async () => {
    setRunningAll(true);
    try {
      const results = await novaApi.runAllDiagnostics();
      const h = await novaApi.getDiagnosticHistory();
      setHistory(h);
      const passedCount = results.filter((r) => r.passed).length;
      addToast({
        type: passedCount === results.length ? "success" : "warning",
        title: "Verification Suite Complete",
        message: `${passedCount}/${results.length} diagnostic checks passed.`,
      });
    } finally {
      setRunningAll(false);
    }
  };

  const handleClear = async () => {
    await novaApi.clearDiagnosticHistory();
    setHistory([]);
  };

  const latestByTest = new Map<string, DiagnosticTestResult>();
  for (const item of history) {
    if (!latestByTest.has(item.test_id)) {
      latestByTest.set(item.test_id, item);
    }
  }

  const total = cases.length;
  const passed = cases.filter((c) => latestByTest.get(c.test_id)?.passed === true).length;
  const failed = cases.filter((c) => latestByTest.get(c.test_id)?.passed === false).length;
  const pending = total - passed - failed;
  const executedPercent = total > 0 ? Math.round(((passed + failed) / total) * 100) : 0;

  return (
    <div className="flex h-full flex-col gap-4 overflow-hidden">
      {/* KPI Summary Bar */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#090f20]/90 p-3">
          <div className="text-[11px] text-slate-400">Total Tests</div>
          <div className="mt-1 font-mono text-lg font-semibold text-slate-100">
            {total}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-500/20 bg-[#090f20]/90 p-3">
          <div className="text-[11px] text-emerald-400">Passed</div>
          <div className="mt-1 font-mono text-lg font-semibold text-emerald-300">
            {passed}
          </div>
        </div>
        <div className="rounded-xl border border-rose-500/20 bg-[#090f20]/90 p-3">
          <div className="text-[11px] text-rose-400">Failed</div>
          <div className="mt-1 font-mono text-lg font-semibold text-rose-300">
            {failed}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#090f20]/90 p-3">
          <div className="text-[11px] text-slate-400">Not Executed</div>
          <div className="mt-1 font-mono text-lg font-semibold text-slate-300">
            {pending}
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
        <div
          className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all duration-300"
          style={{ width: `${runningAll ? 100 : executedPercent}%` }}
        />
      </div>

      <div className="grid flex-1 grid-cols-1 gap-5 overflow-hidden lg:grid-cols-2">
        {/* Test Cases */}
        <div className="flex flex-col overflow-hidden rounded-2xl border border-cyan-500/15 bg-[#090f20]/90 p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FlaskConical className="h-4 w-4 text-cyan-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                V1 Verification Suite
              </h2>
            </div>
            <button
              type="button"
              disabled={runningAll || runningId !== null}
              onClick={() => void handleRunAll()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-40"
            >
              <PlayCircle className="h-3.5 w-3.5" />
              {runningAll ? "Running Suite..." : "Run All Tests"}
            </button>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
            {cases.map((tc) => {
              const latest = latestByTest.get(tc.test_id);
              const isBusy = runningAll || runningId === tc.test_id;
              return (
                <div
                  key={tc.test_id}
                  className="rounded-xl border border-slate-800 bg-[#0e162b]/90 p-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-slate-100">
                          {tc.name}
                        </span>
                        <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] uppercase text-cyan-300">
                          {tc.category}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        {tc.description}
                      </p>
                      {latest && (
                        <div className="mt-2 flex items-center gap-2 text-[11px]">
                          {latest.passed ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5 text-rose-400" />
                          )}
                          <span
                            className={
                              latest.passed
                                ? "text-emerald-300"
                                : "text-rose-300"
                            }
                          >
                            {latest.message}
                          </span>
                          <span className="font-mono text-slate-500">
                            ({latest.duration_ms} ms)
                          </span>
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleRunOne(tc.test_id)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-cyan-500/15 px-2.5 py-1.5 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/25 disabled:opacity-40"
                    >
                      <Play className="h-3 w-3" />
                      {isBusy ? "Running..." : "Run"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Test History */}
        <div className="flex flex-col overflow-hidden rounded-2xl border border-cyan-500/15 bg-[#090f20]/90 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-100">
              Test History
            </h2>
            <button
              type="button"
              onClick={() => void handleClear()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700/70 px-2.5 py-1 text-xs text-slate-300 transition hover:border-rose-500/40 hover:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
            {history.length === 0 ? (
              <p className="text-xs text-slate-500">
                No diagnostic test runs recorded yet.
              </p>
            ) : (
              history.map((item) => (
                <div
                  key={item.run_id}
                  className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-slate-100">
                      {item.name}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        item.passed
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-rose-500/15 text-rose-300"
                      }`}
                    >
                      {item.passed ? "Passed" : "Failed"} · {item.duration_ms}{" "}
                      ms
                    </span>
                  </div>
                  <p className="mt-1 text-slate-400">{item.message}</p>
                  {item.error && (
                    <p className="mt-1 font-mono text-[11px] text-rose-300">
                      {item.error}
                    </p>
                  )}
                  <div className="mt-1.5 text-[10px] text-slate-500">
                    {new Date(item.executed_at).toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
