import type {
  AIConnectionTestResponse,
  AppPreferences,
  ChatMessage,
  ChatResponse,
  DiagnosticTestCase,
  DiagnosticTestResult,
  HealthResponse,
  OrbState,
  SystemStatusResponse,
  TaskMetadata,
  TaskResult,
} from "../types/nova";

const API_BASE = "http://127.0.0.1:8765/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    const text = await response.text();
    let message = text || `HTTP ${response.status}`;
    try {
      const parsed = JSON.parse(text) as { detail?: string };
      if (parsed.detail) message = parsed.detail;
    } catch {
      // Keep plain text error
    }
    throw new Error(message);
  }
  return (await response.json()) as T;
}

export const novaApi = {
  health: () => request<HealthResponse>("/health"),
  status: () => request<SystemStatusResponse>("/status"),
  getSettings: () => request<AppPreferences>("/settings"),
  updateSettings: (updates: Partial<AppPreferences>) =>
    request<AppPreferences>("/settings", {
      method: "PUT",
      body: JSON.stringify(updates),
    }),
  setApiKey: (provider: string, apiKey: string) =>
    request<{ provider: string; configured: boolean; masked_key: string | null }>(
      "/settings/api-key",
      {
        method: "POST",
        body: JSON.stringify({ provider, api_key: apiKey }),
      }
    ),
  deleteApiKey: (provider = "openrouter") =>
    request<{ provider: string; configured: boolean; masked_key: string | null }>(
      `/settings/api-key?provider=${encodeURIComponent(provider)}`,
      { method: "DELETE" }
    ),
  listTasks: () => request<TaskMetadata[]>("/tasks"),
  executeTask: (
    taskId: string,
    parameters: Record<string, unknown> = {},
    confirmed = false
  ) =>
    request<TaskResult>("/tasks/execute", {
      method: "POST",
      body: JSON.stringify({ task_id: taskId, parameters, confirmed }),
    }),
  getTaskHistory: (limit = 50) =>
    request<TaskResult[]>(`/tasks/history?limit=${limit}`),
  clearTaskHistory: () =>
    request<{ status: string }>("/tasks/history", { method: "DELETE" }),
  getChatHistory: (limit = 100) =>
    request<ChatMessage[]>(`/chat/history?limit=${limit}`),
  clearChatHistory: () =>
    request<{ status: string }>("/chat/history", { method: "DELETE" }),
  sendChat: (message: string) =>
    request<ChatResponse>("/chat", {
      method: "POST",
      body: JSON.stringify({ message }),
    }),
  testAiConnection: () =>
    request<AIConnectionTestResponse>("/ai/test-connection", {
      method: "POST",
    }),
  transcribeVoice: (audioBase64: string, mimeType = "audio/webm") =>
    request<{ text: string }>("/voice/transcribe", {
      method: "POST",
      body: JSON.stringify({ audio_base64: audioBase64, mime_type: mimeType }),
    }),
  listDiagnosticCases: () => request<DiagnosticTestCase[]>("/testing/cases"),
  runDiagnosticCase: (testId: string) =>
    request<DiagnosticTestResult>(`/testing/run/${encodeURIComponent(testId)}`, {
      method: "POST",
    }),
  runAllDiagnostics: () =>
    request<DiagnosticTestResult[]>("/testing/run-all", { method: "POST" }),
  getDiagnosticHistory: (limit = 100) =>
    request<DiagnosticTestResult[]>(`/testing/history?limit=${limit}`),
  clearDiagnosticHistory: () =>
    request<{ status: string }>("/testing/history", { method: "DELETE" }),
  streamChat: async (
    message: string,
    handlers: {
      signal?: AbortSignal;
      onStatus?: (orbState: OrbState) => void;
      onDelta?: (delta: string) => void;
      onDone?: (message: ChatMessage, orbState: OrbState) => void;
    }
  ) => {
    const response = await fetch(`${API_BASE}/chat/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
      signal: handlers.signal,
    });

    if (!response.ok || !response.body) {
      const text = await response.text();
      throw new Error(text || `HTTP ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const blocks = buffer.split("\n\n");
      buffer = blocks.pop() ?? "";

      for (const block of blocks) {
        const lines = block.split("\n");
        let eventName = "message";
        let dataStr = "";
        for (const line of lines) {
          if (line.startsWith("event:")) eventName = line.slice(6).trim();
          if (line.startsWith("data:")) dataStr += line.slice(5).trim();
        }
        if (!dataStr) continue;
        const parsed = JSON.parse(dataStr) as Record<string, unknown>;
        if (eventName === "status" && parsed.orb_state) {
          handlers.onStatus?.(parsed.orb_state as OrbState);
        } else if (eventName === "delta" && typeof parsed.delta === "string") {
          handlers.onDelta?.(parsed.delta);
        } else if (eventName === "done") {
          handlers.onDone?.(
            parsed.message as ChatMessage,
            (parsed.orb_state as OrbState) ?? "idle"
          );
        }
      }
    }
  },
};
