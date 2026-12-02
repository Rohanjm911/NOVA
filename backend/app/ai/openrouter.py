from __future__ import annotations

import asyncio
import json
import time
from collections.abc import AsyncIterator
from typing import Any

import httpx

from app.ai.base import AIInterpretation, AIProviderError, AIStreamChunk, BaseAIProvider
from app.core.config import settings
from app.core.schemas import TaskMetadata, TokenUsage

NOVA_SYSTEM_PROMPT = (
    "You are NOVA (Non-Obsolete Virtual Assistant), a Windows 11 desktop personal AI assistant. "
    "Personality: intelligent, calm, friendly, sophisticated, slightly witty, and concise. "
    "You are V1.0 (basic task-based assistant). Never pretend an unsupported task was completed, "
    "never invent execution results, and never output shell/PowerShell commands to execute."
)

RETRYABLE_STATUS_CODES = {429, 500, 502, 503, 504}


class OpenRouterProvider(BaseAIProvider):
    """OpenRouter OpenAI-compatible AI gateway with retries, timeouts, and streaming."""

    def __init__(
        self,
        api_key: str,
        base_url: str | None = None,
        timeout_seconds: float | None = None,
        max_retries: int = 2,
    ) -> None:
        self._api_key = api_key.strip()
        self.base_url = (base_url or settings.openrouter_base_url).rstrip("/")
        self.timeout_seconds = timeout_seconds or settings.request_timeout_seconds
        self.max_retries = max_retries

    def _headers(self) -> dict[str, str]:
        return {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json",
            "HTTP-Referer": "https://nova.local",
            "X-Title": "NOVA Desktop Assistant",
        }

    async def _post_with_retry(self, path: str, payload: dict[str, Any]) -> dict[str, Any]:
        url = f"{self.base_url}{path}"
        last_exc: Exception | None = None

        for attempt in range(self.max_retries + 1):
            try:
                async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                    response = await client.post(url, headers=self._headers(), json=payload)

                if response.status_code in RETRYABLE_STATUS_CODES and attempt < self.max_retries:
                    await asyncio.sleep(0.6 * (attempt + 1))
                    continue

                if response.status_code == 401:
                    raise AIProviderError("OpenRouter rejected the API key (401 Unauthorized).")
                if response.status_code >= 400:
                    raise AIProviderError(
                        f"OpenRouter API error ({response.status_code}): {response.text[:300]}"
                    )

                return response.json()
            except (httpx.TimeoutException, httpx.TransportError) as exc:
                last_exc = exc
                if attempt < self.max_retries:
                    await asyncio.sleep(0.6 * (attempt + 1))
                    continue
                raise AIProviderError(f"Network error contacting OpenRouter: {exc}") from exc

        raise AIProviderError(f"OpenRouter request failed: {last_exc}")

    async def test_connection(self, model: str) -> tuple[bool, int | None, str]:
        start = time.perf_counter()
        try:
            payload = {
                "model": model,
                "messages": [{"role": "user", "content": "Reply with OK."}],
                "max_tokens": 8,
            }
            data = await self._post_with_retry("/chat/completions", payload)
            elapsed_ms = int((time.perf_counter() - start) * 1000)
            choices = data.get("choices") or []
            if not choices:
                return False, elapsed_ms, "OpenRouter returned an empty response."
            return True, elapsed_ms, f"Connected to OpenRouter ({model}) in {elapsed_ms} ms."
        except AIProviderError as exc:
            return False, None, str(exc)

    async def interpret_intent(
        self,
        user_message: str,
        registered_tasks: list[TaskMetadata],
        model: str,
        history: list[dict[str, str]] | None = None,
    ) -> tuple[AIInterpretation, TokenUsage | None]:
        task_catalog = [
            {
                "task_id": t.task_id,
                "name": t.name,
                "description": t.description,
                "required_parameters": t.required_parameters,
                "optional_parameters": t.optional_parameters,
                "risk_level": t.risk_level.value,
                "confirmation_required": t.confirmation_required,
            }
            for t in registered_tasks
        ]

        system_prompt = (
            f"{NOVA_SYSTEM_PROMPT}\n\n"
            "You must classify the user's message into a strict JSON object with keys:\n"
            '- "intent_type": one of "task", "chat", "unsupported", "clarification"\n'
            '- "task_request": null OR {"task_id": str, "task_name": str, "parameters": dict, '
            '"risk_level": "low"|"medium"|"high", "confirmation_required": bool}\n'
            '- "missing_parameters": list of missing required parameter names (if clarification needed)\n'
            '- "reply": concise natural-language response or clarification question.\n\n'
            "Registered V1 Task Allowlist:\n"
            f"{json.dumps(task_catalog, indent=2)}\n\n"
            "Rules:\n"
            "1. Only use a task_id from the Registered V1 Task Allowlist.\n"
            "2. If the user asks for an action not in the allowlist (e.g. deleting files, running arbitrary PowerShell, sending emails), "
            'set intent_type="unsupported" and explain politely in "reply".\n'
            "3. If a supported task is missing required parameters, set intent_type=\"clarification\" and list them.\n"
            "4. If the user is just chatting/greeting, set intent_type=\"chat\".\n"
            "5. Respond ONLY with valid JSON."
        )

        messages: list[dict[str, str]] = [{"role": "system", "content": system_prompt}]
        if history:
            messages.extend(history[-6:])
        messages.append({"role": "user", "content": user_message})

        data = await self._post_with_retry(
            "/chat/completions",
            {
                "model": model,
                "messages": messages,
                "temperature": 0.1,
                "response_format": {"type": "json_object"},
            },
        )

        raw_content = (
            data.get("choices", [{}])[0]
            .get("message", {})
            .get("content", "")
            .strip()
        )
        if not raw_content:
            raise AIProviderError("OpenRouter returned empty intent output.")

        # Strip markdown fences if a model wraps JSON despite response_format
        if raw_content.startswith("```"):
            raw_content = raw_content.strip("`")
            if raw_content.startswith("json"):
                raw_content = raw_content[4:].strip()

        try:
            parsed = json.loads(raw_content)
            interpretation = AIInterpretation.model_validate(parsed)
        except Exception as exc:
            raise AIProviderError(f"Invalid structured intent JSON from model: {exc}") from exc

        usage_raw = data.get("usage")
        usage = (
            TokenUsage(
                prompt_tokens=usage_raw.get("prompt_tokens", 0),
                completion_tokens=usage_raw.get("completion_tokens", 0),
                total_tokens=usage_raw.get("total_tokens", 0),
            )
            if isinstance(usage_raw, dict)
            else None
        )
        return interpretation, usage

    async def stream_chat(
        self,
        messages: list[dict[str, str]],
        model: str,
    ) -> AsyncIterator[AIStreamChunk]:
        url = f"{self.base_url}/chat/completions"
        payload = {
            "model": model,
            "messages": [{"role": "system", "content": NOVA_SYSTEM_PROMPT}, *messages],
            "stream": True,
            "stream_options": {"include_usage": True},
        }

        try:
            async with (
                httpx.AsyncClient(timeout=self.timeout_seconds) as client,
                client.stream("POST", url, headers=self._headers(), json=payload) as resp,
            ):
                    if resp.status_code == 401:
                        raise AIProviderError("OpenRouter rejected the API key (401 Unauthorized).")
                    if resp.status_code >= 400:
                        body = await resp.aread()
                        raise AIProviderError(
                            f"OpenRouter stream error ({resp.status_code}): {body.decode(errors='ignore')[:300]}"
                        )

                    final_usage: TokenUsage | None = None
                    async for line in resp.aiter_lines():
                        if not line or not line.startswith("data:"):
                            continue
                        data_str = line[5:].strip()
                        if data_str == "[DONE]":
                            yield AIStreamChunk(delta="", done=True, usage=final_usage)
                            return

                        try:
                            chunk_json = json.loads(data_str)
                        except json.JSONDecodeError:
                            continue

                        if isinstance(chunk_json.get("usage"), dict):
                            u = chunk_json["usage"]
                            final_usage = TokenUsage(
                                prompt_tokens=u.get("prompt_tokens", 0),
                                completion_tokens=u.get("completion_tokens", 0),
                                total_tokens=u.get("total_tokens", 0),
                            )

                        choices = chunk_json.get("choices") or []
                        if choices:
                            delta = choices[0].get("delta", {}).get("content") or ""
                            if delta:
                                yield AIStreamChunk(delta=delta, done=False)

                    yield AIStreamChunk(delta="", done=True, usage=final_usage)
        except (httpx.TimeoutException, httpx.TransportError) as exc:
            raise AIProviderError(f"Network error during OpenRouter stream: {exc}") from exc
