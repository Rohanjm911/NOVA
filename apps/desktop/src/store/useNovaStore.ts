import { create } from "zustand";
import { novaApi } from "../services/api";
import type {
  AccentTheme,
  AppPreferences,
  ChatMessage,
  OrbState,
  SystemStatusResponse,
  TaskMetadata,
  TaskResult,
  ToastItem,
} from "../types/nova";

export type ActiveTab =
  | "home"
  | "assistant"
  | "tasks"
  | "history"
  | "testing"
  | "settings"
  | "about";

interface PendingConfirmation {
  messageId?: string;
  taskId: string;
  taskName: string;
  parameters: Record<string, unknown>;
  reason: string;
}

interface NovaState {
  activeTab: ActiveTab;
  sidebarCollapsed: boolean;
  orbState: OrbState;
  backendOnline: boolean;
  greeting: string;
  systemStatus: SystemStatusResponse | null;
  preferences: AppPreferences | null;
  registeredTasks: TaskMetadata[];
  taskHistory: TaskResult[];
  messages: ChatMessage[];
  isSending: boolean;
  isSpeaking: boolean;
  abortController: AbortController | null;
  errorBanner: string | null;
  toasts: ToastItem[];
  pendingConfirmation: PendingConfirmation | null;

  // Appearance preferences (local UI state)
  accentTheme: AccentTheme;
  reducedMotion: boolean;
  animationIntensity: "subtle" | "normal" | "dynamic";

  setActiveTab: (tab: ActiveTab) => void;
  toggleSidebar: () => void;
  setOrbState: (state: OrbState) => void;
  setAccentTheme: (theme: AccentTheme) => void;
  setReducedMotion: (enabled: boolean) => void;
  setAnimationIntensity: (intensity: "subtle" | "normal" | "dynamic") => void;
  addToast: (toast: Omit<ToastItem, "id">) => void;
  dismissToast: (id: string) => void;
  setPendingConfirmation: (pending: PendingConfirmation | null) => void;

  initialize: () => Promise<void>;
  refreshStatus: () => Promise<void>;
  sendMessage: (content: string) => Promise<void>;
  stopGeneration: () => void;
  speakText: (text: string) => void;
  stopSpeaking: () => void;
  executeTask: (
    taskId: string,
    parameters?: Record<string, unknown>,
    confirmed?: boolean
  ) => Promise<TaskResult | null>;
  confirmTask: (
    messageId: string | undefined,
    taskId: string,
    parameters: Record<string, unknown>
  ) => Promise<void>;
  updatePreferences: (updates: Partial<AppPreferences>) => Promise<void>;
  saveApiKey: (apiKey: string) => Promise<void>;
  clearApiKey: () => Promise<void>;
  clearChat: () => Promise<void>;
  clearTaskHistory: () => Promise<void>;
}

const DEFAULT_GREETING =
  "NOVA online. All systems operational. How can I help you today?";

export const useNovaStore = create<NovaState>((set, get) => ({
  activeTab: "home",
  sidebarCollapsed: false,
  orbState: "idle",
  backendOnline: false,
  greeting: DEFAULT_GREETING,
  systemStatus: null,
  preferences: null,
  registeredTasks: [],
  taskHistory: [],
  messages: [],
  isSending: false,
  isSpeaking: false,
  abortController: null,
  errorBanner: null,
  toasts: [],
  pendingConfirmation: null,

  accentTheme: "cyan",
  reducedMotion: false,
  animationIntensity: "normal",

  setActiveTab: (activeTab) => set({ activeTab }),
  toggleSidebar: () =>
    set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setOrbState: (orbState) => set({ orbState }),
  setAccentTheme: (accentTheme) => set({ accentTheme }),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
  setAnimationIntensity: (animationIntensity) => set({ animationIntensity }),

  addToast: (toast) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-4), { ...toast, id }] }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 4500);
  },

  dismissToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  setPendingConfirmation: (pendingConfirmation) => set({ pendingConfirmation }),

  initialize: async () => {
    const maxAttempts = 6;
    let lastError: unknown = null;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        const [health, status, prefs, tasks, taskHistory, chatHistory] =
          await Promise.all([
            novaApi.health(),
            novaApi.status(),
            novaApi.getSettings(),
            novaApi.listTasks(),
            novaApi.getTaskHistory(),
            novaApi.getChatHistory(),
          ]);

        const initialMessages: ChatMessage[] =
          chatHistory.length > 0
            ? chatHistory
            : [
                {
                  id: "nova-greeting",
                  role: "assistant",
                  content: health.greeting,
                  timestamp: health.timestamp,
                },
              ];

        set({
          backendOnline: true,
          greeting: health.greeting,
          systemStatus: status,
          preferences: prefs,
          registeredTasks: tasks,
          taskHistory,
          messages: initialMessages,
          errorBanner: null,
          orbState: "idle",
        });
        return;
      } catch (err) {
        lastError = err;
        if (attempt < maxAttempts - 1) {
          await new Promise((r) => setTimeout(r, 700));
        }
      }
    }

    const msg =
      lastError instanceof Error
        ? lastError.message
        : "Unable to connect to NOVA backend.";
    set({
      backendOnline: false,
      orbState: "error",
      errorBanner: `Backend offline: ${msg}. Start FastAPI on 127.0.0.1:8765.`,
    });
  },

  refreshStatus: async () => {
    try {
      const status = await novaApi.status();
      set({ backendOnline: true, systemStatus: status, errorBanner: null });
    } catch {
      set({
        backendOnline: false,
        orbState: "error",
        errorBanner: "Lost connection to NOVA backend (127.0.0.1:8765).",
      });
    }
  },

  sendMessage: async (content: string) => {
    const trimmed = content.trim();
    if (!trimmed || get().isSending) return;

    const controller = new AbortController();
    const optimisticUserMsg: ChatMessage = {
      id: `local-${Date.now()}`,
      role: "user",
      content: trimmed,
      timestamp: new Date().toISOString(),
    };
    const streamingId = `stream-${Date.now()}`;
    const streamingMsg: ChatMessage = {
      id: streamingId,
      role: "assistant",
      content: "",
      timestamp: new Date().toISOString(),
    };

    set((state) => ({
      messages: [...state.messages, optimisticUserMsg, streamingMsg],
      isSending: true,
      abortController: controller,
      orbState: "thinking",
      errorBanner: null,
    }));

    try {
      await novaApi.streamChat(trimmed, {
        signal: controller.signal,
        onStatus: (orbState) => set({ orbState }),
        onDelta: (delta) =>
          set((state) => ({
            messages: state.messages.map((m) =>
              m.id === streamingId ? { ...m, content: m.content + delta } : m
            ),
          })),
        onDone: (finalMsg, orbState) => {
          set((state) => ({
            messages: state.messages.map((m) =>
              m.id === streamingId ? finalMsg : m
            ),
            isSending: false,
            abortController: null,
            orbState:
              finalMsg.task_result?.status === "completed" ? "success" : orbState,
          }));
          if (finalMsg.task_result?.status === "completed") {
            setTimeout(() => {
              if (get().orbState === "success") set({ orbState: "idle" });
            }, 1400);
          }
        },
      });

      const taskHistory = await novaApi.getTaskHistory();
      set({ taskHistory, isSending: false, abortController: null });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        set((state) => ({
          messages: state.messages.map((m) =>
            m.id === streamingId
              ? {
                  ...m,
                  content: m.content
                    ? `${m.content}\n\n_(Generation stopped.)_`
                    : "_(Generation stopped.)_",
                }
              : m
          ),
          isSending: false,
          abortController: null,
          orbState: "idle",
        }));
        return;
      }

      const errMsg = err instanceof Error ? err.message : "Request failed.";
      set((state) => ({
        messages: state.messages.map((m) =>
          m.id === streamingId
            ? {
                ...m,
                content: `Unable to process request: ${errMsg}`,
                is_error: true,
              }
            : m
        ),
        isSending: false,
        abortController: null,
        orbState: "error",
      }));
    }
  },

  stopGeneration: () => {
    const controller = get().abortController;
    if (controller) controller.abort();
  },

  speakText: (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = get().preferences?.speech_speed ?? 1.0;
    utterance.onstart = () => set({ isSpeaking: true, orbState: "speaking" });
    utterance.onend = () => set({ isSpeaking: false, orbState: "idle" });
    utterance.onerror = () => set({ isSpeaking: false, orbState: "idle" });
    window.speechSynthesis.speak(utterance);
  },

  stopSpeaking: () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    set({ isSpeaking: false, orbState: "idle" });
  },

  executeTask: async (taskId, parameters = {}, confirmed = false) => {
    set({ orbState: "executing" });
    try {
      const result = await novaApi.executeTask(taskId, parameters, confirmed);
      const [taskHistory, status] = await Promise.all([
        novaApi.getTaskHistory(),
        novaApi.status(),
      ]);

      if (result.status === "waiting_for_confirmation") {
        set({
          taskHistory,
          systemStatus: status,
          orbState: "idle",
          pendingConfirmation: {
            taskId: result.task_id,
            taskName: result.task_name,
            parameters:
              (result.data?.parameters as Record<string, unknown>) ?? parameters,
            reason: result.message,
          },
        });
        return result;
      }

      const ok = result.status === "completed";
      set({
        taskHistory,
        systemStatus: status,
        orbState: ok ? "success" : "error",
      });
      get().addToast({
        type: ok ? "success" : "error",
        title: result.task_name,
        message: result.message,
      });

      if (ok) {
        setTimeout(() => {
          if (get().orbState === "success") set({ orbState: "idle" });
        }, 1400);
      }
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Task execution failed.";
      set({ orbState: "error", errorBanner: msg });
      get().addToast({ type: "error", title: "Execution Error", message: msg });
      return null;
    }
  },

  confirmTask: async (messageId, taskId, parameters) => {
    set({ orbState: "executing", pendingConfirmation: null });
    try {
      const result = await novaApi.executeTask(taskId, parameters, true);
      const taskHistory = await novaApi.getTaskHistory();
      const ok = result.status === "completed";
      set((state) => ({
        taskHistory,
        orbState: ok ? "success" : "error",
        messages: messageId
          ? state.messages.map((m) =>
              m.id === messageId
                ? {
                    ...m,
                    content: result.message,
                    task_result: result,
                    is_error: !ok,
                  }
                : m
            )
          : state.messages,
      }));
      get().addToast({
        type: ok ? "success" : "error",
        title: result.task_name,
        message: result.message,
      });
      if (ok) {
        setTimeout(() => {
          if (get().orbState === "success") set({ orbState: "idle" });
        }, 1400);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Confirmation failed.";
      set({ orbState: "error", errorBanner: msg });
    }
  },

  updatePreferences: async (updates) => {
    const updated = await novaApi.updateSettings(updates);
    const status = await novaApi.status();
    set({ preferences: updated, systemStatus: status });
  },

  saveApiKey: async (apiKey: string) => {
    const provider = get().preferences?.ai_provider ?? "openrouter";
    await novaApi.setApiKey(provider, apiKey);
    const [prefs, status] = await Promise.all([
      novaApi.getSettings(),
      novaApi.status(),
    ]);
    set({ preferences: prefs, systemStatus: status });
    get().addToast({
      type: "success",
      title: "API Key Saved",
      message: "OpenRouter credential stored in Windows Credential Manager.",
    });
  },

  clearApiKey: async () => {
    const provider = get().preferences?.ai_provider ?? "openrouter";
    await novaApi.deleteApiKey(provider);
    const [prefs, status] = await Promise.all([
      novaApi.getSettings(),
      novaApi.status(),
    ]);
    set({ preferences: prefs, systemStatus: status });
    get().addToast({
      type: "info",
      title: "API Key Removed",
      message: "OpenRouter credential cleared.",
    });
  },

  clearChat: async () => {
    await novaApi.clearChatHistory();
    set({
      messages: [
        {
          id: "nova-greeting",
          role: "assistant",
          content: get().greeting,
          timestamp: new Date().toISOString(),
        },
      ],
    });
  },

  clearTaskHistory: async () => {
    await novaApi.clearTaskHistory();
    set({ taskHistory: [] });
    get().addToast({
      type: "info",
      title: "History Cleared",
      message: "Task execution history has been cleared.",
    });
  },
}));
