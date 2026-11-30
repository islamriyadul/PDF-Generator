"""Remove the Scan to PDF feature from BorrowPDF. Run once from the project root."""
import re, sys
from pathlib import Path

root = Path(".")
if not (root / "backend" / "app").exists():
    sys.exit("Run this from the project root (your Pdf Generator folder).")

def edit(path, fn):
    p = root / path
    t = p.read_text(encoding="utf-8")
    n = fn(t)
    if n == t:
        print("NO CHANGE (already done?):", path)
    else:
        p.write_text(n, encoding="utf-8", newline="")
        print("edited:", path)

# --- backend ---
def tools_py(t):
    t = t.replace("from app.services import scan_sessions\n", "")
    i = t.index('@router.post("/scan-to-pdf")')
    return t[:i].rstrip() + "\n"
edit("backend/app/routers/tools.py", tools_py)

def pdf_ops_py(t):
    m = re.search(r"# -{20,}\n# Scan to PDF\n# -{20,}\n", t)
    if not m:
        return t
    return t[:m.start()].rstrip() + "\n"
edit("backend/app/services/pdf_ops.py", pdf_ops_py)

# --- frontend ---
def app_jsx(t):
    t = t.replace('import Scanner from "./Scanner";\n', "")
    t = re.sub(r'  \{ id: "scan-to-pdf".*\n', "", t)
    t = t.replace(", scan: <Scanner />", "")
    return t
edit("frontend/src/App.jsx", app_jsx)

def tools_js(t):
    t = re.sub(r'  \{ title: "PDF Scanner".*\n', "", t)
    t = t.replace(
        '{ title: "Scans stay on your phone", text: "The scanner works on your device, so your pages are never uploaded." }',
        '{ title: "Free to use", text: "All tools are free. Open a tool, add your file and download the result." }')
    return t
edit("frontend/src/data/tools.js", tools_js)

def icon_jsx(t):
    return re.sub(r'  scanner: .*\n', "", t)
edit("frontend/src/components/ToolIcon.jsx", icon_jsx)

def icons_md(t):
    return re.sub(r'\| PDF Scanner \|.*\n', "", t)
edit("frontend/src/assets/Icons.md", icons_md)

# --- delete files ---
for f in ["backend/app/services/scan_sessions.py",
          "frontend/src/Scanner.jsx", "frontend/src/ScanApp.jsx", "frontend/src/ScanPhone.jsx",
          "frontend/src/scan/cv.js", "frontend/src/scan/pdf.js",
          "frontend/src/scan/store.js", "frontend/src/scan/blobs.js",
          "frontend/src/assets/icons/pdf-scanner.png"]:
    p = root / f
    if p.exists():
        p.unlink(); print("deleted:", f)
d = root / "frontend/src/scan"
if d.exists() and not any(d.iterdir()):
    d.rmdir(); print("deleted folder: frontend/src/scan")
print("\nDone. Now run: cd frontend ; npm uninstall @techstark/opencv-js pdf-lib qrcode tesseract.js")
