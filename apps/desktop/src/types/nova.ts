export type OrbState =
  | "idle"
  | "listening"
  | "thinking"
  | "processing"
  | "executing"
  | "speaking"
  | "success"
  | "error";

export type AccentTheme = "cyan" | "blue" | "violet";

export interface ToastItem {
  id: string;
  type: "success" | "error" | "warning" | "info";
  title: string;
  message: string;
}

export type TaskStatus =
  | "received"
  | "understanding"
  | "validating"
  | "waiting_for_confirmation"
  | "executing"
  | "verifying"
  | "completed"
  | "failed"
  | "cancelled";

export type TaskCategory = "application" | "file" | "browser" | "system";
export type RiskLevel = "low" | "medium" | "high";

export interface HealthResponse {
  status: string;
  app_name: string;
  full_name: string;
  version: string;
  greeting: string;
  timestamp: string;
}

export interface SystemResources {
  local_time: string;
  cpu_percent: number;
  ram_used_gb: number;
  ram_total_gb: number;
  ram_percent: number;
  disk_free_gb: number;
  disk_total_gb: number;
  disk_percent: number;
  os_info: string;
  internet_connected: boolean;
}

export interface SystemStatusResponse {
  backend_online: boolean;
  ai_configured: boolean;
  ai_provider: string;
  selected_model: string;
  voice_available: boolean;
  browser_available: boolean;
  resources: SystemResources;
}

export interface TaskMetadata {
  task_id: string;
  name: string;
  description: string;
  category: TaskCategory;
  risk_level: RiskLevel;
  confirmation_required: boolean;
  required_parameters: string[];
  optional_parameters: string[];
}

export interface TaskResult {
  execution_id: string;
  task_id: string;
  task_name: string;
  category: TaskCategory;
  status: TaskStatus;
  started_at: string;
  completed_at: string | null;
  message: string;
  data: Record<string, unknown>;
  error: string | null;
  verified: boolean;
}

export interface AppPreferences {
  ai_provider: string;
  selected_model: string;
  theme: string;
  voice_enabled: boolean;
  speech_speed: number;
  approved_directories: string[];
  api_key_configured: boolean;
  api_key_masked: string | null;
}

export interface TokenUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

export interface AIConnectionTestResponse {
  ok: boolean;
  provider: string;
  model: string;
  latency_ms: number | null;
  message: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | string;
  content: string;
  timestamp: string;
  task_result?: TaskResult | null;
  usage?: TokenUsage | null;
  is_error?: boolean;
}

export interface ChatResponse {
  reply: ChatMessage;
  orb_state: OrbState;
}

export interface DiagnosticTestCase {
  test_id: string;
  name: string;
  category: string;
  description: string;
}

export interface DiagnosticTestResult {
  run_id: string;
  test_id: string;
  name: string;
  category: string;
  passed: boolean;
  duration_ms: number;
  message: string;
  error: string | null;
  executed_at: string;
}
