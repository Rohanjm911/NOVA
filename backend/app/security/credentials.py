from __future__ import annotations

import keyring
from keyring.errors import KeyringError

SERVICE_NAME = "NOVA_Desktop_Assistant"


def mask_api_key(api_key: str | None) -> str | None:
    if not api_key:
        return None
    stripped = api_key.strip()
    if len(stripped) <= 8:
        return "****"
    return f"{stripped[:6]}...{stripped[-4:]}"


def save_api_key(provider: str, api_key: str) -> str:
    cleaned = api_key.strip()
    if not cleaned:
        raise ValueError("API key cannot be empty.")
    account = f"{provider}_api_key"
    keyring.set_password(SERVICE_NAME, account, cleaned)
    return mask_api_key(cleaned) or "****"


def get_api_key(provider: str) -> str | None:
    account = f"{provider}_api_key"
    try:
        return keyring.get_password(SERVICE_NAME, account)
    except KeyringError:
        return None


def delete_api_key(provider: str) -> bool:
    account = f"{provider}_api_key"
    try:
        existing = keyring.get_password(SERVICE_NAME, account)
        if existing is None:
            return False
        keyring.delete_password(SERVICE_NAME, account)
        return True
    except KeyringError:
        return False


def get_api_key_status(provider: str) -> tuple[bool, str | None]:
    key = get_api_key(provider)
    if not key:
        return False, None
    return True, mask_api_key(key)
