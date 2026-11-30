"""Backend upgrade for the new Edit PDF editor (works on a fresh project and on the first version of this upgrade).
Run once from the project root (the folder with 'backend' and 'frontend').
Adds: copy / rotate / delete / add pages, pictures and signatures, redact, comments, crop, watermark, text formatting
(alignment, line spacing, letter spacing, horizontal scaling, underline, strike-through) and opacity."""
import re, sys
from pathlib import Path

ops = Path("backend/app/services/pdf_ops.py")
tools = Path("backend/app/routers/tools.py")
if not ops.exists() or not tools.exists():
    sys.exit("Run this from the project root (the folder that contains 'backend' and 'frontend').")

NEW_CODE = r'''MAX_EDIT_IMAGES = 12
MAX_EDIT_IMAGE_BYTES = 5 * 1024 * 1024
_ALIGNS = {"left", "center", "right", "justify"}
_FONT_METRICS = ((0.905, 0.212), (0.891, 0.216), (0.832, 0.300))  # ascent, descent for sans, serif, mono


def _clean_image(data: bytes) -> bytes:
    """Check an uploaded image and return PNG or JPEG bytes."""
    try:
        im = Image.open(io.BytesIO(data))
        fmt = (im.format or "").upper()
        if fmt not in ("PNG", "JPEG", "WEBP", "GIF", "BMP"):
            raise ValueError
        if im.width * im.height > 25_000_000:
            raise ValueError("big")
        im.load()
    except ValueError as e:
        raise ValueError("The image is too large" if str(e) == "big" else "Unsupported image. Use PNG or JPG")
    except Exception:
        raise ValueError("Unsupported image. Use PNG or JPG")
    if fmt in ("PNG", "JPEG"):
        return data
    buf = io.BytesIO()
    im.convert("RGBA").save(buf, "PNG")
    return buf.getvalue()


def _image_with_opacity(data: bytes, opacity: float) -> bytes:
    """Return the picture as PNG with its transparency multiplied by opacity (0.05 to 1)."""
    im = Image.open(io.BytesIO(data)).convert("RGBA")
    alpha = im.getchannel("A").point(lambda v: int(v * opacity))
    im.putalpha(alpha)
    buf = io.BytesIO()
    im.save(buf, "PNG")
    return buf.getvalue()


def _apply_plan(doc, plan_json: str):
    """Pages the user copied, rotated, deleted or added. Returns the new document."""
    try:
        plan = json.loads(plan_json)
    except ValueError:
        raise ValueError("Invalid page data")
    if not isinstance(plan, list) or not plan:
        raise ValueError("A PDF needs at least one page")
    if len(plan) > MAX_EDIT_PAGES * 2:
        raise ValueError(f"Too many pages (max {MAX_EDIT_PAGES * 2})")
    ref = doc[0].rect
    new = pymupdf.open()
    try:
        for e in plan:
            if not isinstance(e, dict):
                raise ValueError("Invalid page data")
            src, rot = e.get("src"), e.get("rot", 0)
            if rot not in (0, 90, 180, 270) or isinstance(rot, bool):
                raise ValueError("Invalid page rotation")
            if src is None:
                page = new.new_page(width=ref.width, height=ref.height)
            else:
                if isinstance(src, bool) or not isinstance(src, int) or not 0 <= src < doc.page_count:
                    raise ValueError("Invalid page number")
                new.insert_pdf(doc, from_page=src, to_page=src)
                page = new[-1]
            if rot:
                page.set_rotation((page.rotation + rot) % 360)
    except Exception:
        new.close()
        raise
    return new


def _draw_text_block(page, rect, text, o, rot, where):
    """Write text in a box. Handles alignment, line height, letter spacing, underline and strike-through.
    rect and all positions are in the displayed page (they are un-rotated when drawn)."""
    font = o.get("font", "helv")
    if font not in EDIT_FONTS:
        raise ValueError("Unknown font")
    size = _num(o.get("size", 12), 4, 200)
    col = _rgb01(o.get("color", "#000000"))
    align = o.get("align", "left")
    if align not in _ALIGNS:
        raise ValueError("Unknown text alignment")
    lh = _num(o.get("lh", 1.2), 0.8, 3.0)
    ls = _num(o.get("ls", 0), -0.05, 0.5)
    ul, st = o.get("ul") is True, o.get("st") is True
    hs = _num(o.get("hs", 1), 0.5, 3.0)
    op = _num(o.get("op", 1), 0.05, 1.0)

    fam = next(i for i, s in enumerate(_FONT_SETS) if font in s)
    asc, desc = _FONT_METRICS[fam]
    fobj = pymupdf.Font(font)
    step = ls * size

    def width(s):
        return (fobj.text_length(s, fontsize=size) + step * len(s)) * hs

    d0 = pymupdf.Matrix(page.derotation_matrix.a, page.derotation_matrix.b,
                        page.derotation_matrix.c, page.derotation_matrix.d, 0, 0)
    stretch = (~d0) * pymupdf.Matrix(hs, 0, 0, 1, 0, 0) * d0  # horizontal scaling along the text direction

    maxw = rect.width
    lines = []  # (text, last line of its paragraph)
    for para in text.replace("\r", "").replace("\t", "    ").split("\n"):
        if not para.strip():
            lines.append(("", True))
            continue
        cur = ""
        for w in re.findall(r"\s*\S+", para):
            if cur and width(cur + w) > maxw + 0.01:
                lines.append((cur, False))
                cur = w.lstrip()
            else:
                cur += w
            while width(cur) > maxw and len(cur) > 1:  # one very long word
                k = len(cur)
                while k > 1 and width(cur[:k]) > maxw:
                    k -= 1
                lines.append((cur[:k], False))
                cur = cur[k:]
        lines.append((cur, True))

    pitch = size * lh
    if len(lines) * pitch > rect.height * 1.05 + 1:
        raise ValueError(f"Text does not fit its box on {where}. Make the box bigger or the text smaller")

    shape = page.new_shape()
    marks = False

    def put(s, x, base):
        kw = dict(fontsize=size, fontname=font, color=col, rotate=rot, fill_opacity=op)
        p0 = pymupdf.Point(x, base) * page.derotation_matrix
        if not step:
            if hs != 1:
                kw["morph"] = (p0, stretch)
            page.insert_text(p0, s, **kw)
            return
        cx = x
        for ch in s:
            if ch != " ":
                p1 = pymupdf.Point(cx, base) * page.derotation_matrix
                k2 = dict(kw)
                if hs != 1:
                    k2["morph"] = (p1, stretch)
                page.insert_text(p1, ch, **k2)
            cx += (fobj.text_length(ch, fontsize=size) + step) * hs

    def line_mark(x0, x1, y):
        nonlocal marks
        a = pymupdf.Point(x0, y) * page.derotation_matrix
        b = pymupdf.Point(x1, y) * page.derotation_matrix
        shape.draw_line(a, b)
        shape.finish(color=col, width=max(0.5, size * 0.06), stroke_opacity=op)
        marks = True

    for i, (s, last) in enumerate(lines):
        txt = s.rstrip()
        if not txt.strip():
            continue
        base = rect.y0 + i * pitch + (pitch - (asc + desc) * size) / 2 + asc * size
        lead = width(txt[: len(txt) - len(txt.lstrip())])
        words = txt.split()
        if align == "justify" and not last and len(words) > 1:
            total = sum(width(w) - step * hs for w in words)
            gap = (maxw - lead - total) / (len(words) - 1)
            x = rect.x0 + lead
            for w in words:
                put(w, x, base)
                x += width(w) - step * hs + gap
            xa, xb = rect.x0 + lead, rect.x1
        else:
            w_all = width(txt) - step * hs
            x0 = rect.x0 if align in ("left", "justify") else (
                rect.x0 + (maxw - w_all) / 2 if align == "center" else rect.x1 - w_all)
            put(txt, x0, base)
            xa, xb = x0 + lead, x0 + w_all
        if ul:
            line_mark(xa, xb, base + size * 0.12)
        if st:
            line_mark(xa, xb, base - size * 0.3)
    if marks:
        shape.commit()


def edit_pdf(src: Path, ops_json: str, out: Path, plan_json: str = "", images: list | None = None) -> None:
    try:
        ops = json.loads(ops_json)
    except ValueError:
        raise ValueError("Invalid edit data")
    if not isinstance(ops, list) or (not ops and not plan_json.strip()):
        raise ValueError("Make a change first")
    if len(ops) > MAX_EDIT_OPS:
        raise ValueError(f"Too many changes (max {MAX_EDIT_OPS})")
    images = [_clean_image(b) for b in (images or [])]
    if len(images) > MAX_EDIT_IMAGES:
        raise ValueError(f"Too many images (max {MAX_EDIT_IMAGES})")

    latin = pymupdf.Font("helv")

    def check_text(t):
        if not isinstance(t, str) or len(t) > 5000:
            raise ValueError("Invalid text")
        for ch in t:
            if ch not in "\n\r\t " and not latin.has_glyph(ord(ch)):
                raise ValueError(
                    f"The character '{ch}' is not supported yet. "
                    "Use Latin letters, numbers and common symbols"
                )

    doc = _open_checked(src)
    watermark = None
    try:
        if doc.page_count > MAX_EDIT_PAGES:
            raise ValueError(f"Too many pages (max {MAX_EDIT_PAGES})")
        if plan_json.strip():
            old = doc
            doc = _apply_plan(old, plan_json)
            old.close()
        by_page = {}
        for op in ops:
            if not isinstance(op, dict) or op.get("type") not in EDIT_TYPES:
                raise ValueError("Invalid edit data")
            if op["type"] == "watermark":
                watermark = op
                continue
            pno = op.get("page")
            if isinstance(pno, bool) or not isinstance(pno, int) or not 1 <= pno <= doc.page_count:
                raise ValueError(f"Pages must be between 1 and {doc.page_count}")
            by_page.setdefault(pno, []).append(op)

        for pno, plist in by_page.items():
            page = doc[pno - 1]
            rot = page.rotation
            where = f"page {pno}"

            # 1. Remove what is under whiteouts, redactions and replaced lines
            covers = [o for o in plist if o["type"] in ("whiteout", "replace", "redact")]
            for o in covers:
                page.add_redact_annot(
                    _op_rect(page, o, shrink=0.1 if o["type"] == "replace" else 0.0),
                    fill=(0, 0, 0) if o["type"] == "redact" else (1, 1, 1),
                )
            if covers:
                page.apply_redactions(images=2)

            # 2. Shapes
            shape, drew = page.new_shape(), False
            for o in plist:
                t = o["type"]
                opa = _num(o.get("op", 0.35 if t == "highlight" else 1), 0.05, 1.0)
                if t == "highlight":
                    shape.draw_rect(_op_rect(page, o))
                    shape.finish(color=None, fill=_rgb01(o.get("color", "#ffe600")), fill_opacity=opa)
                    drew = True
                elif t in ("rect", "ellipse"):
                    col, sw = _rgb01(o.get("color", "#000000")), _num(o.get("sw", 1), 0.25, 20)
                    fcol = _rgb01(o.get("fc", o.get("color", "#000000")))
                    r = _op_rect(page, o)
                    shape.draw_rect(r) if t == "rect" else shape.draw_oval(r)
                    shape.finish(color=col, fill=fcol if o.get("fill") is True else None, width=sw,
                                 fill_opacity=opa, stroke_opacity=opa)
                    drew = True
                elif t == "line":
                    col, sw = _rgb01(o.get("color", "#000000")), _num(o.get("sw", 1), 0.25, 20)
                    shape.draw_line(_op_point(page, o.get("x1"), o.get("y1")),
                                    _op_point(page, o.get("x2"), o.get("y2")))
                    shape.finish(color=col, width=sw, closePath=False, stroke_opacity=opa)
                    drew = True
                elif t == "draw":
                    col, sw = _rgb01(o.get("color", "#000000")), _num(o.get("sw", 1), 0.25, 20)
                    pts = o.get("pts")
                    if not isinstance(pts, list) or not 2 <= len(pts) <= 2000:
                        raise ValueError("Invalid drawing")
                    points = []
                    for p in pts:
                        if not isinstance(p, list) or len(p) != 2:
                            raise ValueError("Invalid drawing")
                        points.append(_op_point(page, p[0], p[1]))
                    shape.draw_polyline(points)
                    shape.finish(color=col, width=sw, closePath=False, lineCap=1, lineJoin=1, stroke_opacity=opa)
                    drew = True
            if drew:
                shape.commit()

            # 3. Images (pictures, signatures, stamps)
            for o in plist:
                if o["type"] != "image":
                    continue
                ref = o.get("ref")
                if isinstance(ref, bool) or not isinstance(ref, int) or not 0 <= ref < len(images):
                    raise ValueError("Missing image")
                data = images[ref]
                opa = _num(o.get("op", 1), 0.05, 1.0)
                if opa < 1:
                    data = _image_with_opacity(data, opa)
                page.insert_image(_op_rect(page, o), stream=data, keep_proportion=False,
                                  rotate=rot, overlay=True)

            # 4. Text on top
            W, H = page.rect.width, page.rect.height
            for o in plist:
                if o["type"] not in ("text", "replace"):
                    continue
                txt = o.get("text", "")
                check_text(txt)
                if not txt.strip():
                    continue  # an empty replacement just removes the line
                if o["type"] == "text":
                    x, y = _num(o.get("x"), 0, 1), _num(o.get("y"), 0, 1)
                    w, h = _num(o.get("w"), 0.001, 1), _num(o.get("h"), 0.001, 1)
                    box = pymupdf.Rect(x * W, y * H, min(x + w, 1) * W, min(y + h, 1) * H)
                    _draw_text_block(page, box, txt, o, rot, where)
                else:
                    font = o.get("font", "helv")
                    if font not in EDIT_FONTS:
                        raise ValueError("Unknown font")
                    size = _num(o.get("size", 12), 4, 200)
                    col = _rgb01(o.get("color", "#000000"))
                    line = txt.replace("\n", " ")
                    if o.get("ls") or o.get("ul") is True or o.get("st") is True or o.get("hs", 1) != 1 or o.get("op", 1) != 1:
                        # same drawing code as a text box, but a single line starting at the original position
                        ox, oy = _num(o.get("ox"), 0, 1) * W, _num(o.get("oy"), 0, 1) * H
                        fobj = pymupdf.Font(font)
                        wide = (fobj.text_length(line, fontsize=size) + _num(o.get("ls", 0), -0.05, 0.5) * size * len(line)) * _num(o.get("hs", 1), 0.5, 3.0)
                        fam = next(i for i, s in enumerate(_FONT_SETS) if font in s)
                        a_, d_ = _FONT_METRICS[fam]
                        box = pymupdf.Rect(ox, oy - a_ * size, ox + wide + 2, oy + d_ * size)
                        oo = dict(o, lh=(a_ + d_), align="left")
                        _draw_text_block(page, box, line, oo, rot, where)
                    else:
                        page.insert_text(_op_point(page, o.get("ox"), o.get("oy")), line, fontsize=size,
                                         fontname=font, color=col, rotate=rot)

            # 5. Comments (sticky notes)
            for o in plist:
                if o["type"] != "note":
                    continue
                note = o.get("text", "")
                if not isinstance(note, str) or len(note) > 2000:
                    raise ValueError("Invalid comment")
                if not note.strip():
                    continue
                annot = page.add_text_annot(_op_point(page, o.get("x"), o.get("y")), note, icon="Note")
                annot.set_colors(stroke=(1, 0.8, 0))
                annot.update()

            # 6. Crop is last, so everything above is drawn first
            crops = [o for o in plist if o["type"] == "crop"]
            if crops:
                page.set_cropbox(_op_rect(page, crops[-1]))

        doc.save(out, garbage=3, deflate=True)
    finally:
        doc.close()

    if watermark:
        tmp = out.with_name("wm_" + out.name)
        add_watermark(out, str(watermark.get("text", "")), str(watermark.get("size", 60)),
                      str(watermark.get("color", "#888888")), str(watermark.get("opacity", 30)),
                      str(watermark.get("angle", 45)), str(watermark.get("layout", "center")),
                      str(watermark.get("position", "over")), "", tmp)
        tmp.replace(out)
'''

t = ops.read_text(encoding="utf-8")
if "_image_with_opacity" in t:
    sys.exit("Already done.")
t, n1 = re.subn(r'EDIT_TYPES = \{[^}]*\}',
                'EDIT_TYPES = {"text", "replace", "whiteout", "highlight", "rect", "ellipse", "line", "draw",\n'
                '              "image", "redact", "note", "crop", "watermark"}', t, count=1)
end = t.find("# ---------------------------------------------------------------\n# Page numbers and watermark")
start = t.find("MAX_EDIT_IMAGES = 12")            # first version of this upgrade is already in the file
if start < 0:
    start = t.find("def edit_pdf(src: Path, ops_json: str, out: Path) -> None:")   # original file
if n1 != 1 or start < 0 or end < 0 or start > end:
    sys.exit("STOP: could not find the place to change in pdf_ops.py. Nothing was saved. Send me this message.")
t = t[:start] + NEW_CODE.strip("\n") + "\n\n\n" + t[end:]

r = tools.read_text(encoding="utf-8")
if "plan: str" not in r:
    new_endpoint = '''@router.post("/edit-pdf")
def edit_pdf(
    background: BackgroundTasks,
    file: UploadFile = File(...),
    ops: str = Form("[]"),
    plan: str = Form(""),
    images: list[UploadFile] = File(default=[]),
):
    require_ext([file], (".pdf",))
    if len(images) > pdf_ops.MAX_EDIT_IMAGES:
        raise HTTPException(400, f"Too many images (max {pdf_ops.MAX_EDIT_IMAGES})")
    image_data = []
    for im in images:
        data = im.file.read(pdf_ops.MAX_EDIT_IMAGE_BYTES + 1)
        if len(data) > pdf_ops.MAX_EDIT_IMAGE_BYTES:
            raise HTTPException(400, "An image is larger than 5 MB")
        image_data.append(data)
    job_dir, src = fs.save_upload(file, ".pdf")
    background.add_task(fs.cleanup, job_dir)
    out = job_dir / "edited.pdf"
    try:
        pdf_ops.edit_pdf(src, ops, out, plan, image_data)
    except ValueError as e:
        raise HTTPException(400, str(e))
    except Exception as e:
        raise HTTPException(500, f"Edit failed: {e}")
    return FileResponse(out, filename=Path(file.filename).stem + "_edited.pdf")
'''
    r, n2 = re.subn(r'@router\.post\("/edit-pdf"\)\ndef edit_pdf\(.*?\n\n\n(?=@router\.post\("/add-page-numbers"\))',
                    lambda m: new_endpoint + "\n\n", r, count=1, flags=re.S)
    if n2 != 1:
        sys.exit("STOP: could not find the edit-pdf endpoint in tools.py. Nothing was saved. Send me this message.")
    tools.write_text(r, encoding="utf-8", newline="")
    print("edited: backend/app/routers/tools.py")
ops.write_text(t, encoding="utf-8", newline="")
print("edited: backend/app/services/pdf_ops.py")
print("Done. Restart the backend (it restarts by itself if you use --reload).")
