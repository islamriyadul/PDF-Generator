"""Backend for the new tool pages: a first-page preview of a PDF, and OCR mode for PDF to Word.
Run once from the project root (the folder that contains 'backend' and 'frontend')."""
import re, sys
from pathlib import Path

conv = Path("backend/app/routers/convert.py")
tools = Path("backend/app/routers/tools.py")
if not conv.exists() or not tools.exists():
    sys.exit("Run this from the project root (the folder that contains 'backend' and 'frontend').")

# ---------- convert.py: PDF -> Word with Basic / OCR mode ----------
c = conv.read_text(encoding="utf-8")
if 'mode: str = Form("basic")' in c:
    print("already done: convert.py")
else:
    if "from app.services import pdf_tools" not in c:
        if "from app.services import pdf_ops\n" not in c:
            sys.exit("STOP: could not find the imports in convert.py. Nothing was saved. Send me this message.")
        c = c.replace("from app.services import pdf_ops\n", "from app.services import pdf_ops\nfrom app.services import pdf_tools\n", 1)
    new_fn = '''@router.post("/pdf-to-word")
def pdf_to_word(
    background: BackgroundTasks,
    file: UploadFile = File(...),
    mode: str = Form("basic"),
    lang: str = Form("eng"),
):
    if mode not in ("basic", "ocr"):
        raise HTTPException(400, "Unknown mode")
    job_dir, src = fs.save_upload(file, ".pdf")
    background.add_task(fs.cleanup, job_dir)
    source = src
    if mode == "ocr":  # scanned PDF: read the text first, then convert
        requested = lang.split("+")
        installed = set(pdf_tools.list_ocr_langs())
        if not (1 <= len(requested) <= 3) or any(l not in installed for l in requested):
            raise HTTPException(400, "Unsupported language")
        ocr_out = job_dir / "ocr.pdf"
        try:
            pdf_tools.ocr_pdf(src, lang, ocr_out)
        except ValueError as e:
            raise HTTPException(400, str(e))
        except Exception as e:
            raise HTTPException(500, f"OCR failed: {e}")
        source = ocr_out
    out = job_dir / "output.docx"
    try:
        cv = Converter(str(source))
        cv.convert(str(out))
        cv.close()
    except Exception as e:
        raise HTTPException(500, f"Conversion failed: {e}")
    return FileResponse(out, filename=Path(file.filename).stem + ".docx")


'''
    c, n = re.subn(r'@router\.post\("/pdf-to-word"\)\ndef pdf_to_word\(.*?\n\n\n(?=# -{10,} Office)', lambda m: new_fn, c, count=1, flags=re.S)
    if n != 1:
        sys.exit("STOP: could not find pdf_to_word in convert.py. Nothing was saved. Send me this message.")
    conv.write_text(c, encoding="utf-8", newline="")
    print("edited: convert.py")

# ---------- tools.py: first-page preview ----------
t = tools.read_text(encoding="utf-8")
if "/pdf-preview" in t:
    print("already done: tools.py")
else:
    if "import base64" not in t:
        t = t.replace("from pathlib import Path\n", "import base64\nfrom pathlib import Path\n", 1)
    if "import pymupdf" not in t:
        t = t.replace("from fastapi import APIRouter", "import pymupdf\nfrom fastapi import APIRouter", 1)
    endpoint = '''@router.post("/pdf-preview")
def pdf_preview(background: BackgroundTasks, file: UploadFile = File(...)):
    """First page of a PDF as a picture, for the preview next to the tool options."""
    require_ext([file], (".pdf",))
    job_dir, src = fs.save_upload(file, ".pdf")
    background.add_task(fs.cleanup, job_dir)
    try:
        doc = pymupdf.open(src)
    except Exception:
        return {"ok": False, "reason": "damaged"}
    try:
        if doc.needs_pass:
            return {"ok": False, "reason": "locked"}
        if doc.page_count < 1:
            return {"ok": False, "reason": "damaged"}
        page = doc[0]
        zoom = min(2.0, 640 / max(page.rect.width, 1))
        pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), alpha=False)
        return {"ok": True, "pages": doc.page_count, "w": pix.width, "h": pix.height,
                "image": base64.b64encode(pix.tobytes("jpeg", jpg_quality=80)).decode()}
    except Exception:
        return {"ok": False, "reason": "damaged"}
    finally:
        doc.close()


'''
    anchor = '@router.get("/ocr-languages")'
    if t.count(anchor) != 1:
        sys.exit("STOP: could not find the place to add the preview in tools.py. Nothing was saved. Send me this message.")
    t = t.replace(anchor, endpoint + anchor, 1)
    tools.write_text(t, encoding="utf-8", newline="")
    print("edited: tools.py")
print("Done. Restart the backend (it restarts by itself if you use --reload).")
