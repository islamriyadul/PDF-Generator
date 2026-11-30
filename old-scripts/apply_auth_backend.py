"""Backend for accounts (sign up, log in, log out). Run once from the project root (the folder with 'backend' and 'frontend').
First add the two files: backend/app/services/auth.py and backend/app/routers/auth.py"""
import sys
from pathlib import Path

root = Path(".")
for need in ["backend/app/services/auth.py", "backend/app/routers/auth.py"]:
    if not (root / need).exists():
        sys.exit(f"First add the file {need}, then run this script again.")

def edit(path, pairs, append=None):
    p = root / path
    if not p.exists():
        sys.exit(f"STOP: {path} not found. Run this from the project root. Nothing was changed.")
    t = p.read_text(encoding="utf-8")
    if all(new in t for _, new in pairs) and (append is None or append.strip() in t):
        print("already done:", path); return
    for old, new in pairs:
        if new in t:
            continue
        if t.count(old) != 1:
            sys.exit(f"STOP: could not find the place to change in {path}. Nothing was saved for this file. Send me this message.")
        t = t.replace(old, new)
    if append and append.strip() not in t:
        t = t.rstrip("\n") + "\n" + append
    p.write_text(t, encoding="utf-8", newline="")
    print("edited:", path)

edit("backend/app/core/config.py", [], append='''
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
''')
edit("backend/app/main.py", [
    ("from app.routers import convert, tools", "from app.routers import auth, convert, tools"),
    ("    allow_origin_regex=LAN_REGEX,\n", "    allow_origin_regex=LAN_REGEX,\n    allow_credentials=True,   # the login cookie must be allowed\n"),
    ("app.include_router(tools.router)\n", "app.include_router(tools.router)\napp.include_router(auth.router)\n"),
])
gi = root / ".gitignore"
line = "backend/data/"
t = gi.read_text(encoding="utf-8") if gi.exists() else ""
if line not in t:
    gi.write_text(t.rstrip("\n") + "\n" + line + "\n", encoding="utf-8", newline="")
    print("edited: .gitignore (the user database is not saved in Git)")
env = root / "backend" / ".env"
GID = "537712980908-po8b0speid7l6ef6gipr5s72simobua8.apps.googleusercontent.com"
et = env.read_text(encoding="utf-8") if env.exists() else "# Settings for this computer. This file is not saved in Git.\n"
if "GOOGLE_CLIENT_ID" not in et:
    env.write_text(et.rstrip("\n") + "\nGOOGLE_CLIENT_ID=" + GID + "\n", encoding="utf-8", newline="")
    print("edited: backend/.env (your Google Client ID)")
print("Done. Restart the backend.")
