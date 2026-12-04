"""Accounts: users, passwords and login sessions. Data is stored in PostgreSQL (psycopg)."""
import base64
import hashlib
import hmac
import json
import re
from html import escape as html_escape
import secrets
import threading
import time
import urllib.parse
import urllib.request

import psycopg
from psycopg.errors import UniqueViolation
from psycopg.rows import dict_row

from app.core.config import (DB_HOST, DB_NAME, DB_PASSWORD, DB_PORT, DB_USER, FRONTEND_URL, GOOGLE_CLIENT_ID,
                             RESET_MINUTES, SESSION_DAYS)
from app.services.mailer import send_mail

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
            con.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE")
            con.execute("UPDATE users SET email_verified = TRUE WHERE google_sub IS NOT NULL AND NOT email_verified")
            con.execute(
                """
                CREATE TABLE IF NOT EXISTS password_resets (
                    token_hash TEXT PRIMARY KEY,
                    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    expires_at BIGINT NOT NULL
                )
                """
            )
            con.execute("CREATE INDEX IF NOT EXISTS password_resets_user_idx ON password_resets (user_id)")
            con.execute(
                """
                CREATE TABLE IF NOT EXISTS file_history (
                    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    file_name TEXT NOT NULL,
                    tool_used TEXT NOT NULL,
                    file_size TEXT,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
                )
                """
            )
            con.execute("CREATE INDEX IF NOT EXISTS file_history_user_idx ON file_history (user_id, created_at DESC)")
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
    # has_password tells the website whether to show "Set password" or "Change password"
    return {"id": row["id"], "name": row["name"], "email": row["email"], "has_password": bool(row.get("password_hash"))}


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
    return {"id": uid, "name": name, "email": email, "has_password": True}


def login(email: str, password: str) -> dict:
    email = (email or "").strip().lower()
    with _db() as con:
        row = con.execute("SELECT * FROM users WHERE email = %s", (email,)).fetchone()
    stored = row["password_hash"] if row and row["password_hash"] else _DUMMY_HASH
    good = verify_password(password or "", stored)
    if row and not row["password_hash"] and row["google_sub"]:
        raise AuthError('This account uses Google. Click "Continue with Google", or use "Forgot password?" to create a password.', 401)
    if not (row and row["password_hash"] and good):
        raise AuthError("Wrong email or password.", 401)
    return _public(row)


# ---------------------------------------------------------------- recent file history
# Only the NAME, TOOL, SIZE and TIME are saved. The PDF itself is never stored.
HISTORY_KEEP = 50   # older rows of one user are deleted automatically


def format_size(num_bytes) -> str | None:
    try:
        n = float(num_bytes)
    except (TypeError, ValueError):
        return None
    if n < 1024:
        return f"{int(n)} B"
    if n < 1024 * 1024:
        return f"{n / 1024:.0f} KB"
    return f"{n / (1024 * 1024):.1f} MB"


def log_file_activity(user_id: int, file_name: str, tool_used: str, file_size: str | None = None) -> None:
    name = re.sub(r"[\x00-\x1f]", "", (file_name or "").replace("\\", "/").split("/")[-1]).strip()[:200] or "file"
    with _db() as con:
        con.execute("INSERT INTO file_history (user_id, file_name, tool_used, file_size) VALUES (%s, %s, %s, %s)",
                    (user_id, name, tool_used[:60], file_size))
        con.execute(
            "DELETE FROM file_history WHERE user_id = %s AND id NOT IN "
            "(SELECT id FROM file_history WHERE user_id = %s ORDER BY created_at DESC, id DESC LIMIT %s)",
            (user_id, user_id, HISTORY_KEEP),
        )


def get_history(user_id: int, limit: int = 10) -> list[dict]:
    with _db() as con:
        rows = con.execute(
            "SELECT id, file_name, tool_used, file_size, created_at FROM file_history "
            "WHERE user_id = %s ORDER BY created_at DESC, id DESC LIMIT %s",
            (user_id, limit),
        ).fetchall()
    return [{**r, "created_at": r["created_at"].isoformat()} for r in rows]


def delete_history_item(user_id: int, item_id: int) -> bool:
    with _db() as con:  # user_id in the WHERE: nobody can delete another person's row
        return con.execute("DELETE FROM file_history WHERE id = %s AND user_id = %s RETURNING id",
                           (item_id, user_id)).fetchone() is not None


def clear_history(user_id: int) -> None:
    with _db() as con:
        con.execute("DELETE FROM file_history WHERE user_id = %s", (user_id,))


# ---------------------------------------------------------------- forgot password (reset link by email)
def start_password_reset(email: str) -> tuple[str, str, str] | None:
    """Makes a one-time reset link. Returns (name, email, link), or None when no account has this email."""
    email = clean_email(email)
    with _db() as con:
        row = con.execute("SELECT id, name, email FROM users WHERE email = %s", (email,)).fetchone()
        if not row:
            return None
        now = int(time.time())
        con.execute("DELETE FROM password_resets WHERE user_id = %s OR expires_at < %s", (row["id"], now))
        token = secrets.token_urlsafe(32)   # only a hash of it is saved, like a password
        con.execute("INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (%s, %s, %s)",
                    (_hash_token(token), row["id"], now + RESET_MINUTES * 60))
    return row["name"], row["email"], f"{FRONTEND_URL}/reset-password?token={token}"


def send_reset_email(name: str, email: str, link: str) -> None:
    text = (f"Hi {name},\n\nSomeone asked to reset the password of your BorrowPDF account.\n"
            f"Open this link to choose a new password (it works for {RESET_MINUTES} minutes, one time):\n\n{link}\n\n"
            "If this was not you, ignore this email. Your password stays the same.\n")
    html = (f"<p>Hi {html_escape(name)},</p><p>Someone asked to reset the password of your BorrowPDF account.</p>"
            f'<p><a href="{link}">Choose a new password</a></p>'
            f"<p>The link works for {RESET_MINUTES} minutes and one time. If this was not you, ignore this email.</p>")
    send_mail(email, "Reset your BorrowPDF password", text, html)


def reset_password(token: str, new_password: str) -> None:
    new_password = check_new_password(new_password)   # checked first, so a short password does not use up the link
    if not isinstance(token, str) or not 20 <= len(token) <= 200:
        raise AuthError("This reset link is not valid or has expired. Please ask for a new one.")
    with _db() as con:
        row = con.execute("DELETE FROM password_resets WHERE token_hash = %s AND expires_at > %s RETURNING user_id",
                          (_hash_token(token), int(time.time()))).fetchone()   # deleting = the link works only once
        if not row:
            raise AuthError("This reset link is not valid or has expired. Please ask for a new one.")
        uid = row["user_id"]
        # having the link in the inbox proves the person owns this email
        con.execute("UPDATE users SET password_hash = %s, email_verified = TRUE WHERE id = %s", (hash_password(new_password), uid))
        con.execute("DELETE FROM password_resets WHERE user_id = %s", (uid,))
        con.execute("DELETE FROM sessions WHERE user_id = %s", (uid,))   # log out every device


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
            if row and row["email_verified"]:   # same verified email: connect the Google login to the account
                con.execute("UPDATE users SET google_sub = %s WHERE id = %s", (sub, row["id"]))
            elif row:
                # This email was typed at sign-up but never proven by its owner. Google now proves it, so the real owner
                # takes the account and any password set before is removed (it may have been set by someone else).
                con.execute("UPDATE users SET google_sub = %s, email_verified = TRUE, password_hash = NULL WHERE id = %s", (sub, row["id"]))
                con.execute("DELETE FROM sessions WHERE user_id = %s", (row["id"],))
                row = con.execute("SELECT * FROM users WHERE id = %s", (row["id"],)).fetchone()
            else:
                row = con.execute("INSERT INTO users (name, email, google_sub, created_at) VALUES (%s, %s, %s, %s) RETURNING *",
                                  (name, email, sub, int(time.time()))).fetchone()
    return _public(row)


init_db()
