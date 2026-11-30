"""New tool pages: choose file -> options with preview -> Download page, for every tool.
Replaces the old generic form and the old plain result screens. Run once from the project root."""
import re, sys
from pathlib import Path

src = Path("frontend/src")
if not (src / "App.jsx").exists():
    sys.exit("Run this from the project root (the folder that contains 'frontend' and 'backend').")
for need in ["toolflow/ToolFlow.jsx", "toolflow/ToolResult.jsx", "toolflow/toolMeta.js", "toolflow/toolflow.css"]:
    if not (src / need).exists():
        sys.exit(f"First add the file frontend/src/{need}, then run this script again.")

def must(text, old, new, label, file):
    if text.count(old) != 1:
        sys.exit(f"STOP: could not find the place to change ({label}) in {file}. Nothing was saved for this file. Send me this message.")
    return text.replace(old, new)

# ---------------- App.jsx ----------------
p = src / "App.jsx"
t = p.read_text(encoding="utf-8")
if "ToolFlow" in t:
    print("already done: App.jsx")
else:
    t = must(t, 'import { useEffect, useRef, useState } from "react";\n', "", "react import", "App.jsx")
    t = must(t, 'import FileDrop from "./components/FileDrop";\n', 'import ToolFlow from "./toolflow/ToolFlow";\n', "FileDrop import", "App.jsx")

    # options that become cards, with a short description
    t = must(t, '''  { name: "separate", label: "Output", type: "select", default: "false", options: [
    { value: "false", label: "One PDF with all images" },
    { value: "true", label: "One PDF per image (ZIP)" },
  ] },''', '''  { name: "separate", label: "Output", type: "select", ui: "cards", default: "false", options: [
    { value: "false", label: "One PDF", desc: "All images in one PDF file" },
    { value: "true", label: "One PDF per image", desc: "Separate PDFs, packed in a ZIP file" },
  ] },''', "image output", "App.jsx")
    t = must(t, '''{ id: "pdf-to-word", label: "PDF → Word", desc: "Edit your PDF in Word", endpoint: "/convert/pdf-to-word", accept: ".pdf", out: ".docx" },''',
'''{
    id: "pdf-to-word", label: "PDF → Word", desc: "Edit your PDF in Word",
    endpoint: "/convert/pdf-to-word", accept: ".pdf", out: ".docx",
    fields: [
      { name: "mode", label: "Conversion mode", type: "select", ui: "cards", default: "basic", options: [
        { value: "basic", label: "Basic Mode", desc: "For normal PDFs that already contain text" },
        { value: "ocr", label: "OCR Mode", desc: "For scanned PDFs and photos. Reads the text first, then converts", badge: "crown" },
      ] },
      { name: "lang", label: "Document language", type: "select", default: "eng", optionsUrl: "/tools/ocr-languages",
        options: [{ value: "eng", label: "English" }], showIf: { mode: "ocr" } },
    ],
  },''', "pdf-to-word", "App.jsx")
    t = must(t, '''fields: [{ name: "mode", label: "Output type", type: "select", default: "image", options: [
      { value: "image", label: "Looks identical (not editable)" },
      { value: "editable", label: "Editable (text boxes, shapes, tables)" },
    ] }],''', '''fields: [{ name: "mode", label: "Output type", type: "select", ui: "cards", default: "image", options: [
      { value: "image", label: "Looks identical", desc: "Every slide is a picture of the page (not editable)" },
      { value: "editable", label: "Editable", desc: "Text boxes, shapes and tables you can change" },
    ] }],''', "powerpoint", "App.jsx")
    t = must(t, '''fields: [{ name: "part", label: "PDF/A version", type: "select", default: "2", options: [
      { value: "2", label: "PDF/A-2b (recommended)" },
      { value: "1", label: "PDF/A-1b (oldest, most compatible)" },
      { value: "3", label: "PDF/A-3b (allows attachments)" },
    ] }],''', '''fields: [{ name: "part", label: "PDF/A version", type: "select", ui: "cards", default: "2", options: [
      { value: "2", label: "PDF/A-2b", desc: "Recommended for most files" },
      { value: "1", label: "PDF/A-1b", desc: "Oldest version, works with the most programs" },
      { value: "3", label: "PDF/A-3b", desc: "Allows other files to be attached" },
    ] }],''', "pdfa", "App.jsx")
    t = must(t, '''      { name: "mode", label: "Split by", type: "select", default: "ranges", options: [
        { value: "ranges", label: "Custom ranges" },
        { value: "n", label: "Every N pages" },
        { value: "every", label: "Every page" },
      ] },
      { name: "value", label: "Ranges (1-3,4-6,7) or N (e.g. 2)", type: "text", placeholder: "e.g. 1-3,4-6,7" },''', '''      { name: "mode", label: "Split by", type: "select", ui: "cards", default: "ranges", options: [
        { value: "ranges", label: "Custom ranges", desc: "For example 1-3, 4-6, 7" },
        { value: "n", label: "Every N pages", desc: "For example every 2 pages" },
        { value: "every", label: "Every page", desc: "One file for each page" },
      ] },
      { name: "value", label: "Ranges (1-3,4-6,7) or N (e.g. 2)", type: "text", placeholder: "e.g. 1-3,4-6,7", hideIf: { mode: "every" } },''', "split", "App.jsx")
    t = must(t, '''      { name: "angle", label: "Rotate clockwise", type: "select", default: "90", unit: "°", options: ["90", "180", "270"] },''',
             '''      { name: "angle", label: "Rotate clockwise", type: "select", ui: "cards", default: "90", options: [
        { value: "90", label: "90° right", desc: "A quarter turn clockwise" },
        { value: "180", label: "180°", desc: "Upside down" },
        { value: "270", label: "90° left", desc: "A quarter turn anticlockwise" },
      ] },''', "rotate", "App.jsx")
    t = must(t, '''fields: [{ name: "level", label: "Compression", type: "select", default: "medium", options: [
      { value: "low", label: "Low (best quality)" },
      { value: "medium", label: "Medium (recommended)" },
      { value: "high", label: "High (smallest file)" },
    ] }],''', '''fields: [{ name: "level", label: "Compression level", type: "select", ui: "cards", default: "medium", options: [
      { value: "low", label: "Low", desc: "Best quality, a little smaller" },
      { value: "medium", label: "Medium", desc: "Recommended: good quality, much smaller" },
      { value: "high", label: "High", desc: "Smallest file, lower picture quality" },
    ] }],''', "compress", "App.jsx")

    # remove the old generic form
    a = t.index("const initialValues = (tool) =>")
    b = t.index("/* ---------------- Tool page (one URL per tool) ---------------- */")
    t = t[:a] + t[b:]
    t = must(t, '''  return (
    <div style={{ maxWidth: 1280, margin: "0 auto", padding: "24px 24px 32px" }}>
      {tool.custom ? CUSTOM[tool.custom] : <ToolForm key={tool.id} tool={tool} />}
    </div>
  );''', '''  // tools with their own editor keep a padded container; the other tools use the new three-step pages
  if (!tool.custom) return <ToolFlow key={tool.id} tool={tool} api={API} />;
  return (
    <div style={{ maxWidth: 1280, margin: "0 auto", padding: "24px 24px 32px", overflowX: "clip" }}>
      {CUSTOM[tool.custom]}
    </div>
  );''', "tool page", "App.jsx")
    p.write_text(t, encoding="utf-8", newline="")
    print("edited: App.jsx")

# ---------------- the old result screens of the editors ----------------
def swap_result(name, title, message, note, restart, extra_prefix=""):
    p = src / name
    t = p.read_text(encoding="utf-8")
    if "ToolResult" in t:
        print("already done:", name); return
    pat = re.compile(r"  if \(result\) \{\n    return \(\n      <div style=\{\{ textAlign: \"center\", padding: \"30px 0\" \}\}>.*?\n      </div>\n    \);\n  \}\n", re.S)
    new = f'''  if (result) {{
    return (
      <ToolResult bleed title="{title}" message="{message}" note={{{note}}} file={{result}} onBack={{() => setResult(null)}}
        actions={{[{{ label: "Keep editing", onClick: () => setResult(null) }}, {{ label: "{restart}", onClick: reset }}]}} />
    );
  }}
'''
    t, n = pat.subn(lambda m: new, t, count=1)
    if n != 1:
        print(f"SKIPPED {name} (result screen not found, left unchanged)"); return
    lines = t.split("\n")
    last = max(i for i, l in enumerate(lines) if l.startswith("import "))
    lines.insert(last + 1, 'import ToolResult from "./toolflow/ToolResult";')
    p.write_text("\n".join(lines), encoding="utf-8", newline="")
    print("edited:", name)

swap_result("Organizer.jsx", "Organize PDF", "Your PDF pages have been successfully organized.", '"Your files are deleted from the server right after processing."', "Start over")
swap_result("SignPdf.jsx", "Sign PDF", "Your PDF has been successfully signed.", '"Your file is deleted from the server right after processing."', "Sign another file")
swap_result("Redactor.jsx", "Redact PDF", "The text you chose has been permanently removed from your PDF.",
            '"Open the result and check it before sharing: try to select and search for the removed text. Your original file is not changed."', "Redact another file")
swap_result("Cropper.jsx", "Crop PDF", "Your PDF has been successfully cropped.",
            '"Cropping hides the outside area but does not delete it. For sensitive content, use Redact PDF."', "Crop another file")
swap_result("FormFiller.jsx", "Fill PDF form", "Your PDF form has been successfully filled.",
            '"Open the result and check every field before you send it."', "Fill another form")
# the last button of each editor now leads to the Download page, so its name no longer says Download
for name, a, b in [("Organizer.jsx", "Organize & Download", "Organize PDF"), ("SignPdf.jsx", "Sign & Download", "Sign PDF"),
                   ("Redactor.jsx", "Redact & Download", "Redact PDF"), ("Cropper.jsx", "Crop & Download", "Crop PDF"),
                   ("FormFiller.jsx", "Fill & Download", "Fill PDF form")]:
    p = src / name
    t = p.read_text(encoding="utf-8")
    if a in t:
        p.write_text(t.replace(a, b), encoding="utf-8", newline="")
        print("renamed button in", name)

print("\nDone. Restart the frontend (Ctrl+C, then npm run dev -- --host) and test.")
