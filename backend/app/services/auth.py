"""Accounts: users, passwords and login sessions. Data is stored in PostgreSQL (psycopg)."""
import base64
import hashlib
import hmac
import json
import re
import secrets
import threading
import time
import urllib.parse
import urllib.request

import psycopg
from psycopg.errors import UniqueViolation
from psycopg.rows import dict_row

from app.core.config import DB_HOST, DB_NAME, DB_PASSWORD, DB_PORT, DB_USER, GOOGLE_CLIENT_ID, SESSION_DAYS

COOKIE_NAME = "bp_session"
_EMAIL = re.compile(r"^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$")


class AuthError(Exception):
    """An error with a message that is safe to show to the person, and an HTTP status."""

    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.message, self.status = message, status


# ---------------------------------------------------------------- database
def _db() -> psycopg.Connection:
    """A new connection. Use it as `with _db() as con:` - it saves (commit) and closes at the end."""
    return psycopg.connect(host=DB_HOST, port=DB_PORT, dbname=DB_NAME, user=DB_USER,
                           password=DB_PASSWORD, row_factory=dict_row, connect_timeout=8)


def init_db() -> None:
    try:
        with _db() as con:
            con.execute(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                    name TEXT NOT NULL,
                    email TEXT NOT NULL UNIQUE,
                    password_hash TEXT,
                    google_sub TEXT UNIQUE,
                    created_at BIGINT NOT NULL
                )
                """
            )
            con.execute(
                """
                CREATE TABLE IF NOT EXISTS sessions (
                    token_hash TEXT PRIMARY KEY,
                    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    created_at BIGINT NOT NULL,
                    expires_at BIGINT NOT NULL
                )
                """
            )
            con.execute("CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id)")
            con.execute("CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions (expires_at)")
    except psycopg.Error as e:
        raise RuntimeError(
            f"Cannot connect to PostgreSQL (host={DB_HOST}, port={DB_PORT}, database={DB_NAME}, user={DB_USER}). "
            f"Check DB_* in backend/.env and that PostgreSQL is running. Details: {e}"
        ) from e


# ---------------------------------------------------------------- passwords
_N, _R, _P = 2**14, 8, 1


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    dk = hashlib.scrypt(password.encode(), salt=salt, n=_N, r=_R, p=_P, dklen=32)
    b64 = lambda b: base64.b64encode(b).decode()
    return f"scrypt${_N}${_R}${_P}${b64(salt)}${b64(dk)}"


def verify_password(password: str, stored: str) -> bool:
    try:
        scheme, n, r, p, salt, dk = stored.split("$")
        if scheme != "scrypt":
            return False
        calc = hashlib.scrypt(password.encode(), salt=base64.b64decode(salt), n=int(n), r=int(r), p=int(p), dklen=32)
        return hmac.compare_digest(calc, base64.b64decode(dk))
    except Exception:
        return False


_DUMMY_HASH = hash_password("not-a-real-password")  # used so a missing account takes as long as a real one


# ---------------------------------------------------------------- limits for repeated tries
_hits: dict[str, list[float]] = {}
_lock = threading.Lock()


def rate_limit(key: str, limit: int, window: int) -> None:
    """Allow at most `limit` tries in `window` seconds. Kept in memory: use a shared store (Redis) with several servers."""
    now = time.time()
    with _lock:
        recent = [t for t in _hits.get(key, []) if now - t < window]
        if len(recent) >= limit:
            raise AuthError("Too many tries. Please wait a few minutes and try again.", 429)
        recent.append(now)
        _hits[key] = recent


def clear_limits() -> None:
    with _lock:
        _hits.clear()


# ---------------------------------------------------------------- checks
def clean_name(name: str) -> str:
    name = " ".join((name or "").split())
    if not 1 <= len(name) <= 60 or any(ord(c) < 32 for c in name):
        raise AuthError("Please enter your name (up to 60 letters).")
    return name


def clean_email(email: str) -> str:
    email = (email or "").strip().lower()
    if len(email) > 254 or not _EMAIL.match(email):
        raise AuthError("Please enter a valid email address.")
    return email


def check_new_password(password: str) -> str:
    if not isinstance(password, str) or len(password) < 8:
        raise AuthError("Your password needs at least 8 characters.")
    if len(password) > 128:
        raise AuthError("Your password is too long (up to 128 characters).")
    return password


def _public(row) -> dict:
    return {"id": row["id"], "name": row["name"], "email": row["email"]}


# ---------------------------------------------------------------- sessions
def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def create_session(user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    now = int(time.time())
    with _db() as con:
        con.execute("DELETE FROM sessions WHERE expires_at < %s", (now,))
        con.execute("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (%s, %s, %s, %s)",
                    (_hash_token(token), user_id, now, now + SESSION_DAYS * 86400))
    return token


def user_for_token(token: str | None) -> dict | None:
    if not token:
        return None
    with _db() as con:
        row = con.execute(
            "SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = %s AND s.expires_at > %s",
            (_hash_token(token), int(time.time())),
        ).fetchone()
    return _public(row) if row else None


def end_session(token: str | None) -> None:
    if token:
        with _db() as con:
            con.execute("DELETE FROM sessions WHERE token_hash = %s", (_hash_token(token),))


# ---------------------------------------------------------------- accounts
def register(name: str, email: str, password: str) -> dict:
    name, email, password = clean_name(name), clean_email(email), check_new_password(password)
    pw = hash_password(password)
    try:
        with _db() as con:
            uid = con.execute("INSERT INTO users (name, email, password_hash, created_at) VALUES (%s, %s, %s, %s) RETURNING id",
                              (name, email, pw, int(time.time()))).fetchone()["id"]
    except UniqueViolation:
        raise AuthError("An account with this email already exists. Please log in instead.", 409)
    return {"id": uid, "name": name, "email": email}


def login(email: str, password: str) -> dict:
    email = (email or "").strip().lower()
    with _db() as con:
        row = con.execute("SELECT * FROM users WHERE email = %s", (email,)).fetchone()
    stored = row["password_hash"] if row and row["password_hash"] else _DUMMY_HASH
    good = verify_password(password or "", stored)
    if not (row and row["password_hash"] and good):
        raise AuthError("Wrong email or password. If you signed up with Google, use the Google button.", 401)
    return _public(row)


# ---------------------------------------------------------------- Google sign-in
def _http_json(url: str, headers: dict | None = None) -> dict:
    req = urllib.request.Request(url, headers=headers or {})
    with urllib.request.urlopen(req, timeout=8) as r:  # noqa: S310 (fixed https addresses)
        return json.loads(r.read().decode())


def google_login(access_token: str) -> dict:
    if not GOOGLE_CLIENT_ID:
        raise AuthError("Google sign-in is not set up yet.", 503)
    if not isinstance(access_token, str) or not 10 <= len(access_token) <= 4096:
        raise AuthError("Google sign-in failed. Please try again.")
    try:
        info = _http_json("https://oauth2.googleapis.com/tokeninfo?access_token=" + urllib.parse.quote(access_token))
        # the token must have been made for THIS website, not for another one
        if GOOGLE_CLIENT_ID not in (info.get("aud"), info.get("azp")):
            raise AuthError("Google sign-in failed. Please try again.", 401)
        profile = _http_json("https://www.googleapis.com/oauth2/v3/userinfo", {"Authorization": f"Bearer {access_token}"})
    except AuthError:
        raise
    except Exception:
        raise AuthError("Google sign-in failed. Please try again.", 502)
    sub, email = str(profile.get("sub") or ""), (profile.get("email") or "").strip().lower()
    if not sub or not email or profile.get("email_verified") not in (True, "true"):
        raise AuthError("Your Google email is not verified, so we cannot sign you in.", 401)
    name = " ".join(str(profile.get("name") or email.split("@")[0]).split())[:60] or "Google user"
    with _db() as con:
        row = con.execute("SELECT * FROM users WHERE google_sub = %s", (sub,)).fetchone()
        if not row:
            row = con.execute("SELECT * FROM users WHERE email = %s", (email,)).fetchone()
            if row:  # same verified email: connect the Google login to the existing account
                con.execute("UPDATE users SET google_sub = %s WHERE id = %s", (sub, row["id"]))
            else:
                row = con.execute("INSERT INTO users (name, email, google_sub, created_at) VALUES (%s, %s, %s, %s) RETURNING *",
                                  (name, email, sub, int(time.time()))).fetchone()
    return _public(row)


init_db()
