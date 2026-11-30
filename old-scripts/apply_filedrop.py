"""Put the new file-select design on every tool page. Run once from the project root."""
import re, sys
from pathlib import Path

root = Path(".")
src = root / "frontend" / "src"
if not (src / "App.jsx").exists():
    sys.exit("Run this from the project root (the folder that contains 'frontend' and 'backend').")
for need in ["components/FileDrop.jsx", "styles/filedrop.css"]:
    if not (src / need).exists():
        sys.exit(f"First add the file frontend/src/{need}, then run this script again.")

def load(name): return (src / name).read_text(encoding="utf-8")
def save(name, text): (src / name).write_text(text, encoding="utf-8", newline="")
def must_replace(text, old, new, label):
    if text.count(old) != 1:
        sys.exit(f"STOP: could not find the place to change ({label}). Nothing else was changed after this point. Send me this message.")
    return text.replace(old, new)

# ---------- App.jsx (generic tools) ----------
t = load("App.jsx")
if "FileDrop" in t:
    print("App.jsx: already done")
else:
    t = must_replace(t, 'import { useEffect, useState } from "react";', 'import { useEffect, useRef, useState } from "react";', "react import")
    t = must_replace(t, 'import Footer from "./components/Footer";\n', 'import Footer from "./components/Footer";\nimport FileDrop from "./components/FileDrop";\n', "Footer import")
    t = must_replace(t, '  const [error, setError] = useState("");\n\n  useEffect(() => {\n    (tool.fields',
                     '  const [error, setError] = useState("");\n  const more = useRef(null);\n\n  useEffect(() => {\n    (tool.fields', "ToolForm state")
    old = '''  return (
    <div>
      <input type="file" accept={tool.accept} multiple={tool.multiple}
        onChange={(e) => setFiles(Array.from(e.target.files))} />

      {files.length > 0 && (
        <ul>
          {files.map((f) => (
            <li key={f.name}>{f.name} ({(f.size / 1024 / 1024).toFixed(2)} MB)</li>
          ))}
        </ul>
      )}
'''
    new = '''  if (!files.length) {
    return <FileDrop accept={tool.accept} multiple={tool.multiple} onFiles={setFiles} hint="Max 20 MB per file" />;
  }

  return (
    <div className="fd-card">
      <ul className="fd-files">
        {files.map((f, i) => (
          <li key={f.name + i}>
            <span className="fd-fname">{f.name}</span>
            <span className="fd-fsize">{(f.size / 1024 / 1024).toFixed(2)} MB</span>
            <button type="button" className="fd-link" onClick={() => setFiles(files.filter((_, j) => j !== i))}>Remove</button>
          </li>
        ))}
      </ul>
      {tool.multiple && (
        <>
          <button type="button" className="fd-link" onClick={() => more.current.click()}>+ Add more files</button>
          <input ref={more} type="file" accept={tool.accept} multiple hidden
            onChange={(e) => { setFiles([...files, ...Array.from(e.target.files)]); e.target.value = ""; }} />
        </>
      )}
'''
    t = must_replace(t, old, new, "ToolForm file input")
    t = must_replace(t, '<label key={f.name} style={{ display: "block", marginTop: 12 }}>', '<label key={f.name} className="fd-field">', "field label")
    t = must_replace(t, '<button onClick={handleRun} disabled={disabled} style={{ display: "block", marginTop: 16 }}>', '<button className="fd-run" onClick={handleRun} disabled={disabled}>', "run button")
    t = must_replace(t, '{error && <p style={{ color: "red" }}>{error}</p>}\n    </div>\n  );\n}\n\n/* ---------------- Tool page', '{error && <p className="fd-error">{error}</p>}\n    </div>\n  );\n}\n\n/* ---------------- Tool page', "error line")
    t = must_replace(t, '<div style={{ maxWidth: tool.custom ? 1100 : 560, margin: "30px auto", padding: "0 16px" }}>',
                     '<div style={{ maxWidth: tool.custom ? 1100 : 1280, margin: "30px auto", padding: "0 16px", textAlign: tool.custom ? "left" : "center" }}>', "page wrapper")
    save("App.jsx", t)
    print("edited: App.jsx")

# ---------- custom pages with the same empty screen ----------
pat = re.compile(
    r'<div onDragOver=\{\(e\) => e\.preventDefault\(\)\}\s*'
    r'onDrop=\{\(e\) => \{ e\.preventDefault\(\); (\w+)\(e\.dataTransfer\.files\[0\]\); \}\}\s*'
    r'style=\{\{[^\n]*\}\}>\s*'
    r'<p[^\n]*</p>\s*'
    r'<p style=\{\{ color: "#666" \}\}>([^<]*)</p>\s*'
    r'<button style=\{primary\}[^\n]*</button>\s*</div>\s*'
    r'<input ref=\{fileInput\} type="file" accept="\.pdf" hidden\s*'
    r'onChange=\{[^\n]*\} />')
for name in ["Cropper", "EditPdf", "FormFiller", "Redactor", "SignPdf"]:
    t = load(name + ".jsx")
    if "FileDrop" in t:
        print(name + ".jsx: already done"); continue
    t, n = pat.subn(lambda m: f'<FileDrop accept=".pdf" onFiles={{(f) => {m.group(1)}(f[0])}} hint="{m.group(2)}" />', t)
    if n != 1:
        print(f"SKIPPED {name}.jsx (pattern not found, left unchanged)"); continue
    if t.count("fileInput") == 1:   # nothing else uses it any more
        t = re.sub(r"\n[ \t]*const fileInput = useRef\(null\);", "", t)
        if t.count("useRef") == 1:   # only the import is left
            t = re.sub(r"\buseRef,\s*|,\s*useRef\b", "", t, count=1)
    # add the import after the last import line
    lines = t.split("\n")
    last = max(i for i, l in enumerate(lines) if l.startswith("import "))
    lines.insert(last + 1, 'import FileDrop from "./components/FileDrop";')
    save(name + ".jsx", "\n".join(lines))
    print("edited:", name + ".jsx")

# Organizer
t = load("Organizer.jsx")
if "FileDrop" in t:
    print("Organizer.jsx: already done")
else:
    pat_o = re.compile(
        r'<div\s*onDragOver=\{\(e\) => e\.preventDefault\(\)\}\s*'
        r'onDrop=\{\(e\) => \{ e\.preventDefault\(\); addFiles\(e\.dataTransfer\.files\); \}\}\s*'
        r'style=\{\{[^\n]*\}\}\s*>\s*'
        r'<p[^\n]*</p>\s*<p style=\{hint\}>([^<]*)</p>\s*'
        r'<button className="org-tool".*?Choose PDF files\s*</button>\s*</div>\s*'
        r'<input ref=\{fileInput\} type="file" accept="\.pdf" multiple hidden\s*'
        r'onChange=\{[^\n]*\} />', re.S)
    t, n = pat_o.subn(lambda m: f'<FileDrop accept=".pdf" multiple onFiles={{(f) => addFiles(f)}} hint="{m.group(1)}" />', t)
    if n != 1:
        print("SKIPPED Organizer.jsx (pattern not found, left unchanged)")
    else:
        lines = t.split("\n")
        last = max(i for i, l in enumerate(lines) if l.startswith("import "))
        lines.insert(last + 1, 'import FileDrop from "./components/FileDrop";')
        save("Organizer.jsx", "\n".join(lines))
        print("edited: Organizer.jsx")

print("\nDone. Restart the frontend (Ctrl+C, then npm run dev -- --host) and test.")
