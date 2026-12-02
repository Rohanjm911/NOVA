import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FolderLock,
  History,
  KeyRound,
  Mic,
  Palette,
  PlugZap,
  Sliders,
  Trash2,
} from "lucide-react";
import { novaApi } from "../services/api";
import { useNovaStore } from "../store/useNovaStore";
import type { AccentTheme } from "../types/nova";

const MODEL_PRESETS = [
  "openai/gpt-4o-mini",
  "anthropic/claude-3.5-sonnet",
  "google/gemini-2.0-flash-001",
  "meta-llama/llama-3.3-70b-instruct",
];

type SettingsSection =
  | "general"
  | "appearance"
  | "ai"
  | "voice"
  | "permissions"
  | "history";

export const SettingsPanel: React.FC = () => {
  const {
    preferences,
    systemStatus,
    accentTheme,
    reducedMotion,
    animationIntensity,
    setAccentTheme,
    setReducedMotion,
    setAnimationIntensity,
    updatePreferences,
    saveApiKey,
    clearApiKey,
    clearChat,
    clearTaskHistory,
  } = useNovaStore();

  const [section, setSection] = useState<SettingsSection>("ai");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [modelInput, setModelInput] = useState(
    preferences?.selected_model ?? "openai/gpt-4o-mini"
  );
  const [statusMessage, setStatusMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [testingConnection, setTestingConnection] = useState(false);

  if (!preferences) {
    return (
      <div className="rounded-2xl border border-cyan-500/15 bg-[#090f20]/90 p-6 text-sm text-slate-400">
        Connect to backend to load NOVA settings.
      </div>
    );
  }

  const handleSaveKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKeyInput.trim()) return;
    await saveApiKey(apiKeyInput.trim());
    setApiKeyInput("");
    setStatusMessage({
      ok: true,
      text: "OpenRouter API key saved securely in Windows Credential Manager.",
    });
  };

  const handleSaveModel = async () => {
    await updatePreferences({ selected_model: modelInput.trim() });
    setStatusMessage({ ok: true, text: "Model preference updated." });
  };

  const handleTestConnection = async () => {
    setTestingConnection(true);
    setStatusMessage(null);
    try {
      const res = await novaApi.testAiConnection();
      setStatusMessage({ ok: res.ok, text: res.message });
    } catch (err) {
      setStatusMessage({
        ok: false,
        text: err instanceof Error ? err.message : "Connectivity check failed.",
      });
    } finally {
      setTestingConnection(false);
    }
  };

  const sections: {
    id: SettingsSection;
    label: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    { id: "ai", label: "AI Configuration", icon: KeyRound },
    { id: "appearance", label: "Appearance", icon: Palette },
    { id: "voice", label: "Voice", icon: Mic },
    { id: "permissions", label: "Permissions", icon: FolderLock },
    { id: "history", label: "History", icon: History },
    { id: "general", label: "General", icon: Sliders },
  ];

  return (
    <div className="flex h-full flex-col gap-4 overflow-hidden md:flex-row">
      {/* Settings Navigation */}
      <div className="flex shrink-0 flex-row gap-1 overflow-x-auto rounded-2xl border border-slate-800 bg-[#090f20]/90 p-2 md:w-52 md:flex-col">
        {sections.map((s) => {
          const Icon = s.icon;
          const active = section === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setSection(s.id)}
              className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition ${
                active
                  ? "bg-cyan-500/15 text-cyan-200"
                  : "text-slate-400 hover:bg-slate-800/50 hover:text-slate-200"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
              <span className="whitespace-nowrap">{s.label}</span>
            </button>
          );
        })}
      </div>

      {/* Settings Content */}
      <div className="flex-1 space-y-4 overflow-y-auto pr-1">
        {statusMessage && (
          <div
            className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs ${
              statusMessage.ok
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                : "border-rose-500/30 bg-rose-500/10 text-rose-200"
            }`}
          >
            {statusMessage.ok ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-rose-400" />
            )}
            {statusMessage.text}
          </div>
        )}

        {section === "ai" && (
          <div className="space-y-4 rounded-2xl border border-cyan-500/15 bg-[#090f20]/90 p-5">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                OpenRouter AI Configuration
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                API keys are stored locally in Windows Credential Manager and
                are never exposed unmasked to the frontend.
              </p>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-2.5 text-xs">
              <span className="text-slate-400">Credential Status</span>
              {preferences.api_key_configured ? (
                <div className="flex items-center gap-3">
                  <span className="font-mono text-emerald-300">
                    {preferences.api_key_masked}
                  </span>
                  <button
                    type="button"
                    onClick={() => void clearApiKey()}
                    className="inline-flex items-center gap-1 text-rose-400 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              ) : (
                <span className="text-amber-300">Not configured</span>
              )}
            </div>

            <form
              onSubmit={(e) => void handleSaveKey(e)}
              className="flex flex-wrap gap-2.5"
            >
              <input
                type="password"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder="Paste OpenRouter API key (sk-or-...)"
                className="min-w-[200px] flex-1 rounded-xl border border-slate-700/80 bg-slate-950/75 px-3.5 py-2 text-xs text-slate-100 placeholder-slate-500"
              />
              <button
                type="submit"
                disabled={!apiKeyInput.trim()}
                className="rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-40"
              >
                Save Key
              </button>
              <button
                type="button"
                disabled={testingConnection || !preferences.api_key_configured}
                onClick={() => void handleTestConnection()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-slate-900 px-3.5 py-2 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/15 disabled:opacity-40"
              >
                <PlugZap className="h-3.5 w-3.5" />
                {testingConnection ? "Testing..." : "Test Connection"}
              </button>
            </form>

            <div>
              <label className="mb-1.5 block text-xs text-slate-400">
                Selected Model Identifier
              </label>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {MODEL_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setModelInput(preset)}
                    className={`rounded-lg border px-2 py-1 font-mono text-[10px] transition ${
                      modelInput === preset
                        ? "border-cyan-400/50 bg-cyan-500/15 text-cyan-200"
                        : "border-slate-700/70 bg-slate-900/60 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <div className="flex gap-2.5">
                <input
                  type="text"
                  value={modelInput}
                  onChange={(e) => setModelInput(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-700/80 bg-slate-950/75 px-3.5 py-2 font-mono text-xs text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => void handleSaveModel()}
                  className="rounded-xl bg-indigo-500/25 px-4 py-2 text-xs font-medium text-indigo-200 transition hover:bg-indigo-500/35"
                >
                  Apply
                </button>
              </div>
            </div>
          </div>
        )}

        {section === "appearance" && (
          <div className="space-y-4 rounded-2xl border border-cyan-500/15 bg-[#090f20]/90 p-5">
            <h2 className="text-sm font-semibold text-slate-100">
              Appearance & Motion
            </h2>
            <div>
              <label className="mb-2 block text-xs text-slate-400">
                ORB Accent Palette
              </label>
              <div className="flex gap-2">
                {(["cyan", "blue", "violet"] as AccentTheme[]).map((theme) => (
                  <button
                    key={theme}
                    type="button"
                    onClick={() => setAccentTheme(theme)}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-medium capitalize transition ${
                      accentTheme === theme
                        ? "border-cyan-400/50 bg-cyan-500/15 text-cyan-200"
                        : "border-slate-800 bg-slate-950/60 text-slate-400"
                    }`}
                  >
                    {theme}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs text-slate-400">
                ORB Animation Intensity
              </label>
              <div className="flex gap-2">
                {(["subtle", "normal", "dynamic"] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setAnimationIntensity(lvl)}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-medium capitalize transition ${
                      animationIntensity === lvl
                        ? "border-cyan-400/50 bg-cyan-500/15 text-cyan-200"
                        : "border-slate-800 bg-slate-950/60 text-slate-400"
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-xs">
              <span className="text-slate-300">Reduced Motion</span>
              <input
                type="checkbox"
                checked={reducedMotion}
                onChange={(e) => setReducedMotion(e.target.checked)}
                className="h-4 w-4 accent-cyan-400"
              />
            </label>
          </div>
        )}

        {section === "voice" && (
          <div className="space-y-4 rounded-2xl border border-cyan-500/15 bg-[#090f20]/90 p-5">
            <h2 className="text-sm font-semibold text-slate-100">
              Voice Interaction
            </h2>
            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-2.5 text-xs">
              <span className="text-slate-400">Speech Recognition (STT)</span>
              <span
                className={
                  systemStatus?.voice_available
                    ? "text-emerald-300"
                    : "text-amber-300"
                }
              >
                {systemStatus?.voice_available
                  ? "Faster-Whisper Ready"
                  : "Unavailable"}
              </span>
            </div>

            <div>
              <label className="mb-1.5 flex items-center justify-between text-xs text-slate-400">
                <span>TTS Speech Speed</span>
                <span className="font-mono text-cyan-300">
                  {preferences.speech_speed.toFixed(2)}x
                </span>
              </label>
              <input
                type="range"
                min="0.5"
                max="2.0"
                step="0.05"
                value={preferences.speech_speed}
                onChange={(e) =>
                  void updatePreferences({
                    speech_speed: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-cyan-400"
              />
            </div>
          </div>
        )}

        {section === "permissions" && (
          <div className="space-y-4 rounded-2xl border border-cyan-500/15 bg-[#090f20]/90 p-5">
            <h2 className="text-sm font-semibold text-slate-100">
              Approved Filesystem Scope
            </h2>
            <p className="text-xs text-slate-400">
              File operations in NOVA V1 are strictly restricted to these
              approved directories. File deletion is disabled.
            </p>
            <div className="space-y-1.5">
              {preferences.approved_directories.map((dir) => (
                <div
                  key={dir}
                  className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 font-mono text-xs text-slate-300"
                >
                  {dir}
                </div>
              ))}
            </div>
          </div>
        )}

        {section === "history" && (
          <div className="space-y-4 rounded-2xl border border-cyan-500/15 bg-[#090f20]/90 p-5">
            <h2 className="text-sm font-semibold text-slate-100">
              Local Persistence & History
            </h2>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void clearChat()}
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20"
              >
                Clear Conversation History
              </button>
              <button
                type="button"
                onClick={() => void clearTaskHistory()}
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20"
              >
                Clear Task Execution History
              </button>
            </div>
          </div>
        )}

        {section === "general" && (
          <div className="space-y-3 rounded-2xl border border-cyan-500/15 bg-[#090f20]/90 p-5 text-xs text-slate-300">
            <h2 className="text-sm font-semibold text-slate-100">
              General Preferences
            </h2>
            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-2.5">
              <span className="text-slate-400">Assistant Mode</span>
              <span className="font-mono text-cyan-300">
                V1.0 Predefined Task Engine
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-2.5">
              <span className="text-slate-400">Backend Endpoint</span>
              <span className="font-mono text-slate-300">
                http://127.0.0.1:8765
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
