import React from "react";
import { ShieldCheck, Sparkles } from "lucide-react";
import { useNovaStore } from "../store/useNovaStore";
import { NovaOrb } from "./NovaOrb";

export const AboutPanel: React.FC = () => {
  const { orbState, accentTheme, reducedMotion, animationIntensity } =
    useNovaStore();

  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto pr-1">
      <div className="flex flex-col items-center gap-5 rounded-2xl border border-cyan-500/15 bg-[#090f20]/90 p-6 sm:flex-row">
        <NovaOrb
          state={orbState}
          size={130}
          accentTheme={accentTheme}
          reducedMotion={reducedMotion}
          intensity={animationIntensity}
          showLabel={false}
        />
        <div>
          <div className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-cyan-400">
            <Sparkles className="h-3.5 w-3.5" />
            NOVA V1.0
          </div>
          <h1 className="mt-1 text-xl font-semibold text-slate-100">
            Non-Obsolete Virtual Assistant
          </h1>
          <p className="mt-1 text-sm text-cyan-300/90">
            Your Intelligence. Your Control.
          </p>
          <p className="mt-2 max-w-2xl text-xs leading-relaxed text-slate-400">
            NOVA V1 is a task-based Windows 11 desktop personal AI assistant.
            Natural-language instructions are interpreted into validated
            structured requests and executed strictly through an allowlisted
            central Task Registry with confirmation checkpoints and local
            credential protection.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-[#090f20]/90 p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-100">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            V1 Security & Scope
          </div>
          <ul className="space-y-2 text-xs text-slate-400">
            <li>• Centralized allowlisted TaskRegistry only</li>
            <li>• No arbitrary PowerShell or shell execution</li>
            <li>• Approved-directory file access (no file deletion in V1)</li>
            <li>• Windows Credential Manager API key protection</li>
            <li>• Explicit confirmation checkpoints before overwrites</li>
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#090f20]/90 p-5">
          <div className="mb-3 text-sm font-semibold text-slate-100">
            Technology Stack
          </div>
          <div className="grid grid-cols-2 gap-2 font-mono text-xs text-slate-300">
            <div className="rounded-lg bg-slate-950/70 px-3 py-2">Tauri 2 + Rust</div>
            <div className="rounded-lg bg-slate-950/70 px-3 py-2">React + TypeScript</div>
            <div className="rounded-lg bg-slate-950/70 px-3 py-2">Python + FastAPI</div>
            <div className="rounded-lg bg-slate-950/70 px-3 py-2">SQLite + Pydantic</div>
            <div className="rounded-lg bg-slate-950/70 px-3 py-2">OpenRouter AI</div>
            <div className="rounded-lg bg-slate-950/70 px-3 py-2">Playwright + Whisper</div>
          </div>
        </div>
      </div>
    </div>
  );
};
