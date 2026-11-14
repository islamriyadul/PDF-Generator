from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pdf2docx import Converter

from app.core.config import MAX_SIZE
from app.services import files as fs
from app.services import pdf_ops
from app.services import pdf_tools
from app.services.html_pdf import html_to_pdf
from app.services.office import office_to_pdf

router = APIRouter(prefix="/convert", tags=["convert"])


# ---------------- PDF -> Word ----------------
@router.post("/pdf-to-word")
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


# ---------------- Office -> PDF ----------------
def _office_endpoint(background, file, exts):
    job_dir, src = fs.save_upload(file, exts)
    background.add_task(fs.cleanup, job_dir)
    try:
        out = office_to_pdf(src, job_dir)
    except Exception as e:
        raise HTTPException(500, f"Conversion failed: {e}")
    return FileResponse(out, filename=Path(file.filename).stem + ".pdf")


@router.post("/word-to-pdf")
def word_to_pdf(background: BackgroundTasks, file: UploadFile = File(...)):
    return _office_endpoint(background, file, (".docx", ".doc"))


@router.post("/powerpoint-to-pdf")
def powerpoint_to_pdf(background: BackgroundTasks, file: UploadFile = File(...)):
    return _office_endpoint(background, file, (".pptx", ".ppt"))


@router.post("/excel-to-pdf")
def excel_to_pdf(background: BackgroundTasks, file: UploadFile = File(...)):
    return _office_endpoint(background, file, (".xlsx", ".xls"))


# ---------------- HTML -> PDF ----------------
@router.post("/html-to-pdf")
def html_to_pdf_endpoint(background: BackgroundTasks, file: UploadFile = File(...)):
    if Path(file.filename).suffix.lower() not in (".html", ".htm"):
        raise HTTPException(400, "Please upload an .html file")
    raw = file.file.read(MAX_SIZE + 1)
    if len(raw) > MAX_SIZE:
        raise HTTPException(413, "File too large (max 20 MB)")
    job_dir = fs.new_job()
    background.add_task(fs.cleanup, job_dir)
    out = job_dir / "output.pdf"
    try:
        html_to_pdf(raw.decode("utf-8", errors="replace"), out)
    except Exception as e:
        raise HTTPException(500, f"Conversion failed: {e}")
    return FileResponse(out, filename=Path(file.filename).stem + ".pdf")


# ---------------- PDF -> JPG / PNG ----------------
def _pdf_to_images_endpoint(background, file, dpi, fmt):
    if dpi not in (72, 150, 200):
        raise HTTPException(400, "Quality must be 72, 150 or 200 DPI")
    job_dir, src = fs.save_upload(file, ".pdf")
    background.add_task(fs.cleanup, job_dir)
    try:
        out = pdf_ops.pdf_to_images(src, dpi, job_dir, fmt)
    except ValueError as e:
        raise HTTPException(400, str(e))
    except Exception as e:
        raise HTTPException(500, f"Conversion failed: {e}")
    name = Path(file.filename).stem + (".zip" if out.suffix == ".zip" else f".{fmt}")
    return FileResponse(out, filename=name)


@router.post("/pdf-to-jpg")
def pdf_to_jpg(background: BackgroundTasks, file: UploadFile = File(...), dpi: int = Form(150)):
    return _pdf_to_images_endpoint(background, file, dpi, "jpg")


@router.post("/pdf-to-png")
def pdf_to_png(background: BackgroundTasks, file: UploadFile = File(...), dpi: int = Form(150)):
    return _pdf_to_images_endpoint(background, file, dpi, "png")


# ---------------- PDF -> Excel / PowerPoint ----------------
@router.post("/pdf-to-excel")
def pdf_to_excel(background: BackgroundTasks, file: UploadFile = File(...)):
    job_dir, src = fs.save_upload(file, ".pdf")
    background.add_task(fs.cleanup, job_dir)
    out = job_dir / "output.xlsx"
    try:
        pdf_ops.pdf_to_excel(src, out)
    except ValueError as e:
        raise HTTPException(400, str(e))
    except Exception as e:
        raise HTTPException(500, f"Conversion failed: {e}")
    return FileResponse(out, filename=Path(file.filename).stem + ".xlsx")


@router.post("/pdf-to-powerpoint")
def pdf_to_powerpoint(
    background: BackgroundTasks,
    file: UploadFile = File(...),
    mode: str = Form("image"),
):
    if mode not in ("image", "editable"):
        raise HTTPException(400, "Mode must be 'image' or 'editable'")
    job_dir, src = fs.save_upload(file, ".pdf")
    background.add_task(fs.cleanup, job_dir)
    out = job_dir / "output.pptx"
    try:
        pdf_ops.pdf_to_pptx(src, mode, out)
    except ValueError as e:
        raise HTTPException(400, str(e))
    except Exception as e:
        raise HTTPException(500, f"Conversion failed: {e}")
    return FileResponse(out, filename=Path(file.filename).stem + ".pptx")

def _images_endpoint(background, files, exts, size, orientation, margin, separate):
    for f in files:
        if not f.filename.lower().endswith(exts):
            raise HTTPException(400, f"{f.filename}: please upload {' or '.join(exts)} files")
        if f.size and f.size > MAX_SIZE:
            raise HTTPException(413, f"{f.filename} is too large (max 20 MB)")
    sep = separate == "true"
    job_dir = fs.new_job()
    background.add_task(fs.cleanup, job_dir)
    out = job_dir / ("images.zip" if sep else "images.pdf")
    try:
        pdf_ops.images_to_pdf([f.file for f in files], out, size, orientation, margin, sep)
    except ValueError as e:
        raise HTTPException(400, str(e))
    except Exception as e:
        raise HTTPException(500, f"Conversion failed: {e}")
    return FileResponse(out, filename="images.zip" if sep else "images.pdf")


@router.post("/jpg-to-pdf")
def jpg_to_pdf(
    background: BackgroundTasks,
    files: list[UploadFile] = File(...),
    size: str = Form("a4"),
    orientation: str = Form("auto"),
    margin: str = Form("small"),
    separate: str = Form("false"),
):
    return _images_endpoint(background, files, (".jpg", ".jpeg"), size, orientation, margin, separate)


@router.post("/png-to-pdf")
def png_to_pdf(
    background: BackgroundTasks,
    files: list[UploadFile] = File(...),
    size: str = Form("a4"),
    orientation: str = Form("auto"),
    margin: str = Form("small"),
    separate: str = Form("false"),
):
    return _images_endpoint(background, files, (".png",), size, orientation, margin, separate)