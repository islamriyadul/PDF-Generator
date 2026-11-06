import { useRef, useState } from "react";
import "../styles/filedrop.css";

// Big "Select a file" area with drag and drop. Used by every tool page.
// accept: same text as an <input accept> ( ".pdf" or "image/png,image/jpeg" )
// onFiles: called with an array of File objects
// label: button text. hint: small grey line. fileName: show the chosen file. compact: smaller panel.
function matches(file, accept) {
  if (!accept) return true;
  const name = file.name.toLowerCase();
  return accept.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean).some((rule) => {
    if (rule.startsWith(".")) return name.endsWith(rule);
    if (rule.endsWith("/*")) return file.type.toLowerCase().startsWith(rule.slice(0, -1));
    return file.type.toLowerCase() === rule;
  });
}

export default function FileDrop({ accept, multiple = false, onFiles, label, hint, fileName, compact = false }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const [problem, setProblem] = useState("");

  const give = (list) => {
    const all = Array.from(list || []);
    const ok = all.filter((f) => matches(f, accept));
    if (!ok.length) {
      if (all.length) setProblem("This file type is not supported here. Please choose another file.");
      return;
    }
    setProblem("");
    onFiles(multiple ? ok : ok.slice(0, 1));
  };

  return (
    <div className={"fd-zone" + (compact ? " fd-zone--compact" : "") + (over ? " fd-zone--over" : "")}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); give(e.dataTransfer.files); }}>
      <button type="button" className="fd-btn" onClick={() => input.current.click()}>
        {label || (multiple ? "Select files" : "Select a file")}
      </button>
      <p className="fd-or">{multiple ? "Or drop here your documents" : "Or drop here a document"}</p>
      {fileName && <p className="fd-name">{fileName}</p>}
      {hint && <p className="fd-hint">{hint}</p>}
      {problem && <p className="fd-problem" role="alert">{problem}</p>}
      <input ref={input} type="file" accept={accept} multiple={multiple} hidden
        onChange={(e) => { give(e.target.files); e.target.value = ""; }} />
    </div>
  );
}
