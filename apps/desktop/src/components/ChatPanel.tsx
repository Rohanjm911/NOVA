import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Mic,
  MicOff,
  Send,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { novaApi } from "../services/api";
import { useNovaStore } from "../store/useNovaStore";
import { NovaOrb } from "./NovaOrb";

function renderFormattedText(content: string): React.ReactNode {
  const parts = content.split(/(```[\s\S]*?```)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("```") && part.endsWith("```")) {
      const inner = part.slice(3, -3).replace(/^[a-zA-Z0-9_-]+\n/, "");
      return (
        <pre
          key={idx}
          className="my-2 overflow-x-auto rounded-xl border border-slate-700/70 bg-slate-950/90 p-3 font-mono text-xs text-cyan-100"
        >
          <code>{inner}</code>
        </pre>
      );
    }
    return (
      <span key={idx} className="whitespace-pre-wrap">
        {part}
      </span>
    );
  });
}

export const ChatPanel: React.FC = () => {
  const {
    messages,
    isSending,
    isSpeaking,
    orbState,
    accentTheme,
    reducedMotion,
    animationIntensity,
    sendMessage,
    stopGeneration,
    clearChat,
    setPendingConfirmation,
    setOrbState,
    speakText,
    stopSpeaking,
  } = useNovaStore();

  const [input, setInput] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [input]);

  const submitCurrent = async () => {
    if (!input.trim() || isSending) return;
    const text = input;
    setInput("");
    await sendMessage(text);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void submitCurrent();
    }
  };

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const togglePushToTalk = async () => {
    setVoiceNotice(null);
    if (isRecording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      setOrbState("processing");
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceNotice("Microphone capture is not supported in this environment.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const buffer = await blob.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        let binary = "";
        for (let i = 0; i < bytes.byteLength; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        const base64 = btoa(binary);
        try {
          const res = await novaApi.transcribeVoice(base64, "audio/webm");
          if (res.text) {
            await sendMessage(res.text);
          } else {
            setVoiceNotice("No speech detected.");
            setOrbState("idle");
          }
        } catch (err) {
          setVoiceNotice(
            err instanceof Error
              ? err.message
              : "Voice transcription unavailable."
          );
          setOrbState("idle");
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setOrbState("listening");
    } catch {
      setVoiceNotice("Microphone permission denied or unavailable.");
      setOrbState("idle");
    }
  };

  return (
    <div className="flex h-full flex-col rounded-2xl border border-cyan-500/15 bg-[#090f20]/90">
      {/* Compact Assistant Header with live ORB */}
      <div className="flex items-center justify-between border-b border-cyan-500/10 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <NovaOrb
            state={orbState}
            size={44}
            accentTheme={accentTheme}
            reducedMotion={reducedMotion}
            intensity={animationIntensity}
            showLabel={false}
          />
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              NOVA Assistant
            </h2>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-cyan-400">
              {orbState}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void clearChat()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/70 bg-slate-900/60 px-2.5 py-1 text-xs text-slate-300 transition hover:border-rose-500/40 hover:text-rose-300"
          title="Clear conversation"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Clear
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {messages.map((msg) => {
          const isUser = msg.role === "user";
          return (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16 }}
              className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
            >
              <div
                className={`group relative max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  isUser
                    ? "border border-cyan-400/25 bg-cyan-500/12 text-cyan-50"
                    : msg.is_error
                    ? "border border-rose-500/30 bg-rose-950/35 text-rose-100"
                    : "border border-slate-800 bg-[#0e162b] text-slate-200"
                }`}
              >
                <div className="space-y-1">
                  {msg.content ? (
                    renderFormattedText(msg.content)
                  ) : (
                    <span className="text-xs italic text-cyan-300/70">
                      Thinking...
                    </span>
                  )}
                </div>

                {msg.task_result && (
                  <div className="mt-2.5 rounded-xl border border-cyan-500/20 bg-slate-950/70 p-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-cyan-300">
                        {msg.task_result.task_id}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium uppercase ${
                          msg.task_result.status === "completed"
                            ? "bg-emerald-500/15 text-emerald-300"
                            : msg.task_result.status === "waiting_for_confirmation"
                            ? "bg-amber-500/15 text-amber-300"
                            : "bg-rose-500/15 text-rose-300"
                        }`}
                      >
                        {msg.task_result.status === "completed" ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <AlertTriangle className="h-3 w-3" />
                        )}
                        {msg.task_result.status.replace(/_/g, " ")}
                      </span>
                    </div>

                    {msg.task_result.status === "waiting_for_confirmation" && (
                      <div className="mt-2.5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setPendingConfirmation({
                              messageId: msg.id,
                              taskId: msg.task_result!.task_id,
                              taskName: msg.task_result!.task_name,
                              parameters:
                                (msg.task_result!.data?.parameters as Record<
                                  string,
                                  unknown
                                >) ?? {},
                              reason: msg.task_result!.message,
                            })
                          }
                          className="rounded-lg bg-amber-500/20 px-3 py-1 text-[11px] font-medium text-amber-200 transition hover:bg-amber-500/30"
                        >
                          Review & Confirm
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-1.5 flex items-center justify-between gap-3 text-[10px] text-slate-500">
                  <div className="flex items-center gap-2">
                    <span>
                      {new Date(msg.timestamp).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    {msg.usage && msg.usage.total_tokens > 0 && (
                      <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[9px] text-slate-400">
                        {msg.usage.total_tokens} tok
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 opacity-0 transition group-hover:opacity-100">
                    {!isUser && msg.content && (
                      <button
                        type="button"
                        onClick={() => speakText(msg.content)}
                        className="hover:text-cyan-300"
                        title="Read aloud"
                        aria-label="Read message aloud"
                      >
                        <Volume2 className="h-3 w-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCopy(msg.id, msg.content)}
                      className="hover:text-cyan-300"
                      title="Copy message"
                      aria-label="Copy message"
                    >
                      {copiedId === msg.id ? (
                        <Check className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Input Area */}
      <div className="border-t border-cyan-500/10 p-4">
        {voiceNotice && (
          <div className="mb-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200">
            {voiceNotice}
          </div>
        )}

        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {[
              "What time is it?",
              "Check system status",
              "Open Notepad",
            ].map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void sendMessage(prompt)}
                className="rounded-full border border-slate-700/80 bg-slate-900/60 px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-cyan-500/40 hover:text-cyan-200"
              >
                {prompt}
              </button>
            ))}
          </div>

          {isSpeaking && (
            <button
              type="button"
              onClick={stopSpeaking}
              className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 text-xs text-rose-200 hover:bg-rose-500/25"
            >
              <VolumeX className="h-3.5 w-3.5" />
              Stop Speaking
            </button>
          )}
        </div>

        <div className="flex items-end gap-2.5">
          <button
            type="button"
            onClick={() => void togglePushToTalk()}
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition ${
              isRecording
                ? "animate-pulse border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                : "border-slate-700/80 bg-slate-900/70 text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200"
            }`}
            title={isRecording ? "Stop listening" : "Push to talk"}
            aria-label={isRecording ? "Stop listening" : "Push to talk"}
          >
            {isRecording ? (
              <MicOff className="h-4 w-4" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Instruct NOVA (Enter to send, Shift+Enter for new line)..."
            className="max-h-36 flex-1 resize-none rounded-xl border border-slate-700/80 bg-slate-950/75 px-4 py-2.5 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-cyan-400/60"
          />

          {isSending ? (
            <button
              type="button"
              onClick={stopGeneration}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Stop
            </button>
          ) : (
            <button
              type="button"
              disabled={!input.trim()}
              onClick={() => void submitCurrent()}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-cyan-500 px-4 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
