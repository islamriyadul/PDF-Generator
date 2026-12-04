"""Writes the "Recent activity" list.

Every tool answers with a downloaded file (Content-Disposition: attachment). When such an answer is successful (200) and the
person is logged in, we save the file NAME, tool, size and time. The file itself is never kept. Guests are skipped, and a
problem here can never break a download (it runs in the background and every error is only logged).
"""
import asyncio
import logging
import re
import urllib.parse
from http.cookies import SimpleCookie

from app.services import auth as svc

log = logging.getLogger("uvicorn.error")

TOOL_NAMES = {
    "merge-pdf": "Merge PDF", "split-pdf": "Split PDF", "extract-pages": "Extract Pages", "remove-pages": "Remove Pages",
    "organize-pdf": "Organize PDF", "rotate-pdf": "Rotate PDF", "compress-pdf": "Compress PDF", "repair-pdf": "Repair PDF",
    "ocr-pdf": "OCR PDF", "protect-pdf": "Protect PDF", "unlock-pdf": "Unlock PDF", "redact-pdf": "Redact PDF",
    "sign-pdf": "Sign PDF", "crop-pdf": "Crop PDF", "edit-pdf": "Edit PDF", "fill-pdf-form": "Fill PDF Form",
    "flatten-pdf": "Flatten PDF", "add-page-numbers": "Add Page Numbers", "add-watermark": "Add Watermark",
    "pdf-to-pdfa": "PDF to PDF/A", "image-to-pdf": "Image to PDF", "pdf-to-word": "PDF to Word",
    "word-to-pdf": "Word to PDF", "powerpoint-to-pdf": "PowerPoint to PDF", "excel-to-pdf": "Excel to PDF",
    "html-to-pdf": "HTML to PDF", "pdf-to-jpg": "PDF to JPG", "pdf-to-png": "PDF to PNG", "pdf-to-excel": "PDF to Excel",
    "pdf-to-powerpoint": "PDF to PowerPoint", "jpg-to-pdf": "JPG to PDF", "png-to-pdf": "PNG to PDF",
}


def _tool_name(path: str) -> str:
    slug = path.rstrip("/").split("/")[-1]
    return TOOL_NAMES.get(slug) or slug.replace("-", " ").title()


def _file_name(disposition: str) -> str | None:
    m = re.search(r"filename\*=utf-8''([^;]+)", disposition, re.I)   # names with non-English letters
    if m:
        return urllib.parse.unquote(m.group(1))
    m = re.search(r'filename="([^"]+)"', disposition, re.I)
    return m.group(1) if m else None


def _record(cookie_header: str, path: str, headers: dict) -> None:
    try:
        morsel = SimpleCookie(cookie_header).get(svc.COOKIE_NAME)
        user = svc.user_for_token(morsel.value) if morsel else None
        if not user:       # guest: nothing is saved, the tool works as always
            return
        name = _file_name(headers.get("content-disposition", ""))
        if name:
            svc.log_file_activity(user["id"], name, _tool_name(path), svc.format_size(headers.get("content-length")))
    except Exception:
        log.exception("Could not save recent activity")


class FileHistoryMiddleware:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] != "POST" or not scope["path"].startswith(("/tools/", "/convert/")):
            return await self.app(scope, receive, send)

        raw = {k.decode("latin-1").lower(): v.decode("latin-1") for k, v in scope["headers"]}

        async def send_wrapper(message):
            if message["type"] == "http.response.start" and message["status"] == 200:
                out = {k.decode("latin-1").lower(): v.decode("latin-1") for k, v in message.get("headers", [])}
                if "attachment" in out.get("content-disposition", "").lower():
                    asyncio.get_running_loop().run_in_executor(None, _record, raw.get("cookie", ""), scope["path"], out)
            await send(message)

        await self.app(scope, receive, send_wrapper)
