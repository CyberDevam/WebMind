import base64
import hashlib
import hmac
import secrets

from app.config import get_settings


class EncryptionError(Exception):
    """Raised when BYOK key encryption or decryption fails safely."""


def _derive_keys() -> tuple[bytes, bytes]:
    raw_key = get_settings().byok_encryption_key.strip()
    if not raw_key:
        raise EncryptionError(
            "BYOK_ENCRYPTION_KEY is not configured on the backend. Refusing to store credentials."
        )
    enc_key = hashlib.sha256(f"webmind-byok-enc:{raw_key}".encode("utf-8")).digest()
    mac_key = hashlib.sha256(f"webmind-byok-mac:{raw_key}".encode("utf-8")).digest()
    return enc_key, mac_key


def _keystream(enc_key: bytes, nonce: bytes, length: int) -> bytes:
    out = bytearray()
    counter = 0
    while len(out) < length:
        block = hmac.new(
            enc_key, nonce + counter.to_bytes(8, "big"), hashlib.sha256
        ).digest()
        out.extend(block)
        counter += 1
    return bytes(out[:length])


def mask_api_key(api_key: str) -> str:
    cleaned = api_key.strip()
    if len(cleaned) <= 4:
        return "••••"
    return f"••••••••{cleaned[-4:]}"


def encrypt_api_key(plaintext: str) -> str:
    """Encrypt an API key using Encrypt-then-MAC (HMAC-SHA256 authenticated stream cipher)."""
    if not plaintext or not plaintext.strip():
        raise EncryptionError("API key cannot be empty.")
    enc_key, mac_key = _derive_keys()
    nonce = secrets.token_bytes(16)
    data = plaintext.strip().encode("utf-8")
    stream = _keystream(enc_key, nonce, len(data))
    ciphertext = bytes(a ^ b for a, b in zip(data, stream))
    tag = hmac.new(mac_key, b"v1" + nonce + ciphertext, hashlib.sha256).digest()
    return (
        f"v1${base64.b64encode(nonce).decode('ascii')}"
        f"${base64.b64encode(ciphertext).decode('ascii')}"
        f"${base64.b64encode(tag).decode('ascii')}"
    )


def decrypt_api_key(token: str) -> str:
    """Authenticate and decrypt a stored BYOK API key."""
    enc_key, mac_key = _derive_keys()
    try:
        version, nonce_b64, ct_b64, tag_b64 = token.split("$", 3)
        if version != "v1":
            raise EncryptionError("Unsupported encrypted key format.")
        nonce = base64.b64decode(nonce_b64.encode("ascii"))
        ciphertext = base64.b64decode(ct_b64.encode("ascii"))
        tag = base64.b64decode(tag_b64.encode("ascii"))
    except EncryptionError:
        raise
    except Exception as exc:
        raise EncryptionError("Malformed encrypted API key.") from exc

    expected_tag = hmac.new(mac_key, b"v1" + nonce + ciphertext, hashlib.sha256).digest()
    if not hmac.compare_digest(tag, expected_tag):
        raise EncryptionError("Encrypted API key failed integrity verification.")

    stream = _keystream(enc_key, nonce, len(ciphertext))
    plaintext = bytes(a ^ b for a, b in zip(ciphertext, stream))
    return plaintext.decode("utf-8")
