import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[2]  # the backend folder
TMP_DIR = BASE_DIR / "tmp"
TMP_DIR.mkdir(exist_ok=True)

MAX_SIZE = 20 * 1024 * 1024  # 20 MB


# ---- accounts ----


def _load_env_file():
    """Reads backend/.env (lines like KEY=value) if the file exists. The file is not saved in Git."""
    f = BASE_DIR / ".env"
    if f.exists():
        for line in f.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


_load_env_file()
ENV = os.getenv("BP_ENV", "dev")   # set BP_ENV=production on the server
# Comma separated list, for example: BP_ALLOWED_ORIGINS=https://borrowpdf.com,https://www.borrowpdf.com
ALLOWED_ORIGINS = [o.strip() for o in os.getenv("BP_ALLOWED_ORIGINS", "http://localhost:5173").split(",") if o.strip()]
TRUST_PROXY = os.getenv("BP_TRUST_PROXY", "0") == "1"   # 1 only when a proxy in front sets X-Forwarded-For

# ---- PostgreSQL (set these in backend/.env) ----
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_PORT = int(os.getenv("DB_PORT", "5432"))
DB_NAME = os.getenv("DB_NAME", "pdf_toolkit")
DB_USER = os.getenv("DB_USER", "postgres")
DB_PASSWORD = os.getenv("DB_PASSWORD", "")
SESSION_DAYS = 30
COOKIE_SECURE = os.getenv("BP_COOKIE_SECURE", "0") == "1"   # set BP_COOKIE_SECURE=1 when the site runs on HTTPS
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")        # for "Sign in with Google"

# ---- email (for "Forgot password") ----
# Without SMTP_HOST the reset link is only printed in the backend terminal (fine for testing on your PC).
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")   # the address of the website, used inside emails
SMTP_HOST = os.getenv("SMTP_HOST", "")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))        # 587 = STARTTLS, 465 = SSL
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
MAIL_FROM = os.getenv("MAIL_FROM", "") or SMTP_USER or "no-reply@localhost"
RESET_MINUTES = 30                                    # how long a reset link works
