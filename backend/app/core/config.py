from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[2]  # the backend folder
TMP_DIR = BASE_DIR / "tmp"
TMP_DIR.mkdir(exist_ok=True)

MAX_SIZE = 20 * 1024 * 1024  # 20 MB
ALLOWED_ORIGINS = ["http://localhost:5173"]

# ---- accounts ----
import os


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
DATA_DIR = BASE_DIR / "data"   # the user database lives here (it is not saved in Git)
DATA_DIR.mkdir(exist_ok=True)
SESSION_DAYS = 30
COOKIE_SECURE = os.getenv("BP_COOKIE_SECURE", "0") == "1"   # set BP_COOKIE_SECURE=1 when the site runs on HTTPS
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")        # for "Sign in with Google"
