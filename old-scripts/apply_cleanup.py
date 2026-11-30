"""Tool pages: remove the old title and "All tools" link, and show the footer only on the home page. Run once from the project root."""
import sys
from pathlib import Path

p = Path("frontend/src/App.jsx")
if not p.exists():
    sys.exit("Run this from the project root (the folder that contains 'frontend' and 'backend').")
t = p.read_text(encoding="utf-8")
if "useLocation" in t:
    sys.exit("Already done.")

def swap(text, old, new, label):
    if text.count(old) != 1:
        sys.exit(f"STOP: could not find the place to change ({label}). Nothing was saved. Send me this message.")
    return text.replace(old, new)

t = swap(t, 'import { Link, Route, Routes, useParams } from "react-router-dom";',
            'import { Link, Route, Routes, useLocation, useParams } from "react-router-dom";', "router import")

t = swap(t, '''    <div style={{ maxWidth: tool.custom ? 1100 : 1280, margin: "30px auto", padding: "0 16px", textAlign: tool.custom ? "left" : "center" }}>
      <Link to="/">← All tools</Link>
      <h1 style={{ marginBottom: 4 }}>{tool.label}</h1>
      <p style={{ color: "#666", marginTop: 0 }}>{tool.desc}</p>
''', '''    <div style={{ maxWidth: 1280, margin: "0 auto", padding: "24px 24px 32px" }}>
''', "tool page header")

t = swap(t, '    <div className="fd-card">\n', '    <div className="fd-card">\n      <h2 className="fd-title">{tool.label}</h2>\n', "card title")

t = swap(t, 'export default function App() {\n  return (', 'export default function App() {\n  const { pathname } = useLocation();\n  return (', "App start")
t = swap(t, '      <Footer />', '      {pathname === "/" && <Footer />}', "footer")

p.write_text(t, encoding="utf-8", newline="")
print("edited: frontend/src/App.jsx")
print("Now replace frontend/src/styles/filedrop.css with the new file, then check the browser.")
