import "./toolflow.css";

// The Download page. Used by every tool, so the result always looks the same.
// file: { url, name }   actions: small links under the message, for example "Keep editing"
export default function ToolResult({ title, message, note, file, onBack, actions = [], bleed = false }) {
  return (
    <div className={"tf-page" + (bleed ? " tf-bleed" : "")}>
      <div className="tf-bar">
        <button type="button" className="tf-back" onClick={onBack}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 5l-7 7 7 7" /></svg>
          <span>{title}</span>
        </button>
      </div>
      <div className="tf-done">
        <a className="tf-download" href={file.url} download={file.name}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 20h14" /></svg>
          Download
        </a>
        <p className="tf-message" role="status">{message}</p>
        {file.size ? <p className="tf-fileinfo">{file.name} · {file.size}</p> : <p className="tf-fileinfo">{file.name}</p>}
        {note && <p className="tf-note">{note}</p>}
        {actions.length > 0 && (
          <div className="tf-actions">
            {actions.map((a) => <button key={a.label} type="button" onClick={a.onClick}>{a.label}</button>)}
          </div>
        )}
      </div>
    </div>
  );
}
