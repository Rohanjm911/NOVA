from __future__ import annotations

import base64
import importlib.util
import tempfile
from pathlib import Path
from typing import Any


class VoiceUnavailableError(RuntimeError):
    """Raised when optional local speech recognition dependencies are not installed."""


def is_stt_available() -> bool:
    return importlib.util.find_spec("faster_whisper") is not None


class VoiceEngine:
    """Lazy-loaded optional speech recognition engine using Faster-Whisper."""

    def __init__(self) -> None:
        self._model: Any = None

    def _get_model(self) -> Any:
        if not is_stt_available():
            raise VoiceUnavailableError(
                "Faster-Whisper is not installed. Install optional voice dependencies "
                "('pip install faster-whisper') to enable local speech-to-text."
            )
        if self._model is None:
            from faster_whisper import WhisperModel

            self._model = WhisperModel("base", device="cpu", compute_type="int8")
        return self._model

    def transcribe_base64(self, audio_base64: str, suffix: str = ".webm") -> str:
        raw_bytes = base64.b64decode(audio_base64)
        if not raw_bytes:
            raise ValueError("Audio payload is empty.")

        model = self._get_model()
        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
            tmp.write(raw_bytes)
            tmp_path = Path(tmp.name)

        try:
            segments, _info = model.transcribe(str(tmp_path), vad_filter=True)
            text = " ".join(seg.text.strip() for seg in segments if seg.text.strip())
            return text.strip()
        finally:
            tmp_path.unlink(missing_ok=True)
