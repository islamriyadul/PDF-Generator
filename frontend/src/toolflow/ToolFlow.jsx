import { useEffect, useRef, useState } from "react";
import FileDrop from "../components/FileDrop";
import ToolResult from "./ToolResult";
import { fmtSize, metaFor } from "./toolMeta";
import "./toolflow.css";

// The three steps of every tool: 1. choose files, 2. options with a preview, 3. the Download page.
const MAX_FILE = 20 * 1024 * 1024;
let nextId = 1;

const initialValues = (tool) => Object.fromEntries((tool.fields || []).map((f) => [f.name, f.default || ""]));
const sizeText = (n) => fmtSize(n);

function Crown() {
  return (
    <span className="tf-crown" title="Premium feature" aria-label="Premium feature">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" /></svg>
    </span>
  );
}

// the first page of a PDF, the picture itself, or a plain card for other files
function Preview({ file, api, big }) {
  const isPdf = /\.pdf$/i.test(file.name);
  const isImg = /\.(jpe?g|png|gif|webp|bmp)$/i.test(file.name);
  const [st, setSt] = useState({ kind: isPdf || isImg ? "loading" : "doc" });

  useEffect(() => {
    let alive = true;
    if (isImg) {
      const r = new FileReader();
      r.onload = () => alive && setSt({ kind: "img", src: r.result });
      r.readAsDataURL(file);
    } else if (isPdf) {
      const body = new FormData();
      body.append("file", file);
      fetch(`${api}/tools/pdf-preview`, { method: "POST", body })
        .then((r) => r.json())
        .then((d) => alive && setSt(d.ok ? { kind: "img", src: `data:image/jpeg;base64,${d.image}`, pages: d.pages, w: d.w, h: d.h } : { kind: "none", reason: d.reason }))
        .catch(() => alive && setSt({ kind: "none", reason: "offline" }));
    }
    return () => { alive = false; };
  }, [file, api, isPdf, isImg]);

  const ext = (file.name.split(".").pop() || "").toUpperCase().slice(0, 5);
  const ratio = st.w && st.h ? st.w / st.h : 0.77;
  return (
    <div className={"tf-prev" + (big ? " tf-prev--big" : "")} style={st.kind === "img" ? { aspectRatio: String(ratio) } : undefined}>
      {st.kind === "img" && <img src={st.src} alt={`Preview of ${file.name}`} draggable={false} />}
      {st.kind === "loading" && <span className="tf-skel" aria-label="Loading preview" />}
      {st.kind === "doc" && <span className="tf-ext">{ext}</span>}
      {st.kind === "none" && (
        <span className="tf-none">
          <span className="tf-ext">PDF</span>
          <small>{st.reason === "locked" ? "This PDF has a password" : st.reason === "offline" ? "Preview not available" : "This PDF could not be read"}</small>
        </span>
      )}
      {st.pages ? <span className="tf-pages">{st.pages} {st.pages === 1 ? "page" : "pages"}</span> : null}
    </div>
  );
}

function Field({ f, value, set, remote }) {
  const options = f.optionsUrl ? remote[f.name] || f.options : f.options;
  const id = `tf-f-${f.name}`;
  if (f.type === "select" && f.ui === "cards") {
    return (
      <fieldset className="tf-cards">
        <legend>{f.label}</legend>
        {options.map((o) => {
          const v = typeof o === "string" ? o : o.value;
          const on = value === v;
          return (
            <label key={v} className={"tf-card" + (on ? " is-on" : "")}>
              <input type="radio" name={f.name} value={v} checked={on} onChange={() => set(v)} className="tf-sr" />
              <span className="tf-dot" aria-hidden="true" />
              <span className="tf-card-text">
                <b>{typeof o === "string" ? v + (f.unit || "") : o.label}</b>
                {o.desc && <small>{o.desc}</small>}
              </span>
              {o.badge === "crown" && <Crown />}
            </label>
          );
        })}
      </fieldset>
    );
  }
  return (
    <div className="tf-row">
      <label htmlFor={id}>{f.label}{f.required ? <span aria-hidden="true"> *</span> : null}</label>
      {f.type === "select" ? (
        <select id={id} value={value} onChange={(e) => set(e.target.value)}>
          {options.map((o) => {
            const v = typeof o === "string" ? o : o.value;
            return <option key={v} value={v}>{typeof o === "string" ? v + (f.unit || "") : o.label}</option>;
          })}
        </select>
      ) : (
        <input id={id} type={f.type} placeholder={f.placeholder} value={value} required={f.required} aria-required={f.required || undefined}
          onChange={(e) => set(e.target.value)} />
      )}
    </div>
  );
}

export default function ToolFlow({ tool, api }) {
  const meta = metaFor(tool);
  const [step, setStep] = useState("select");      // select | options | working | done
  const [files, setFiles] = useState([]);          // { id, file }
  const [values, setValues] = useState(() => initialValues(tool));
  const [remote, setRemote] = useState({});
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);      // { url, name, size, message }
  const abort = useRef(null);
  const more = useRef(null);

  useEffect(() => {
    (tool.fields || []).forEach((f) => {
      if (!f.optionsUrl) return;
      fetch(`${api}${f.optionsUrl}`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((list) => { if (Array.isArray(list) && list.length) setRemote((p) => ({ ...p, [f.name]: list })); })
        .catch(() => {}); // the built-in options stay if this fails
    });
  }, [tool, api]);

  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);

  const addFiles = (list) => {
    const ok = [];
    for (const f of list) {
      if (f.size > MAX_FILE) { setError(`${f.name} is larger than 20 MB`); continue; }
      ok.push({ id: nextId++, file: f });
    }
    if (!ok.length) return;
    setError("");
    setFiles((cur) => (tool.multiple ? [...cur, ...ok] : ok.slice(0, 1)));
    setStep("options");
  };
  const removeFile = (id) => {
    const rest = files.filter((x) => x.id !== id);
    setFiles(rest);
    if (!rest.length) setStep("select");
  };
  const moveFile = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= files.length) return;
    const c = [...files];
    [c[i], c[j]] = [c[j], c[i]];
    setFiles(c);
  };

  const visible = (f) => !f.showIf || values[Object.keys(f.showIf)[0]] === Object.values(f.showIf)[0];
  const hidden = (f) => f.hideIf && values[Object.keys(f.hideIf)[0]] === Object.values(f.hideIf)[0];
  const shown = (tool.fields || []).filter((f) => visible(f) && !hidden(f));
  const missing = shown.some((f) => f.required && !values[f.name].trim());
  const tooFew = tool.id === "merge-pdf" && files.length < 2;

  const run = async () => {
    setError("");
    setStep("working");
    const ctl = new AbortController();
    abort.current = ctl;
    try {
      const body = new FormData();
      files.forEach((x) => body.append(tool.multiple ? "files" : "file", x.file));
      shown.forEach((f) => body.append(f.name, values[f.name]));
      const res = await fetch(`${api}${tool.endpoint}`, { method: "POST", body, signal: ctl.signal, credentials: "include" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(typeof data.detail === "string" ? data.detail : "Something went wrong. Please try again.");
      }
      const blob = await res.blob();
      const isZip = blob.type.includes("zip") || (tool.out === ".zip");
      const base = tool.name || files[0].file.name.replace(/\.[^.]+$/, "") + (tool.suffix || "");
      const ext = ["pdf-to-jpg", "pdf-to-png"].includes(tool.id) ? (blob.type.includes("zip") ? ".zip" : tool.out)
        : tool.endpoint === "/tools/image-to-pdf" ? (values.separate === "true" ? ".zip" : ".pdf")
        : tool.out;
      const inSize = files.reduce((n, x) => n + x.file.size, 0);
      const ctx = { isZip: isZip || ext === ".zip", inSize, outSize: blob.size, files: files.map((x) => x.file), values };
      setResult({ url: URL.createObjectURL(blob), name: base + ext, size: sizeText(blob.size), message: meta.done(ctx) });
      setStep("done");
    } catch (e) {
      if (e.name === "AbortError") return;
      setError(e.message === "Failed to fetch" ? "The server is not reachable. Please try again in a moment." : e.message);
      setStep("options");
    }
  };
  const cancel = () => { abort.current?.abort(); setStep("options"); };
  const startOver = () => { setResult(null); setFiles([]); setValues(initialValues(tool)); setError(""); setStep("select"); };

  /* ---------- 1. choose files ---------- */
  if (step === "select") {
    return (
      <div className="tf-select">
        <FileDrop accept={tool.accept} multiple={tool.multiple} onFiles={addFiles} hint="Max 20 MB per file" />
        {error && <p className="tf-error" role="alert">{error}</p>}
      </div>
    );
  }

  /* ---------- 3. the Download page ---------- */
  if (step === "done" && result) {
    return (
      <ToolResult title={meta.title} message={result.message} file={result} onBack={() => setStep("options")}
        actions={[{ label: "Start over", onClick: startOver }]} />
    );
  }

  /* ---------- working ---------- */
  if (step === "working") {
    return (
      <div className="tf-page">
        <div className="tf-bar"><h1>{meta.title}</h1></div>
        <div className="tf-work" role="status" aria-live="polite">
          <span className="tf-spin" aria-hidden="true" />
          <p>{meta.working}</p>
          <small>{files.length === 1 ? files[0].file.name : `${files.length} files`}</small>
          <button type="button" className="tf-link" onClick={cancel}>Cancel</button>
        </div>
      </div>
    );
  }

  /* ---------- 2. options ---------- */
  const single = files[0];
  return (
    <div className="tf-page">
      <div className="tf-bar"><h1>{meta.title}</h1></div>
      <div className="tf-opts">
        <section className="tf-left" aria-label="Your file">
          {!tool.multiple ? (
            <>
              <Preview key={single.id} file={single.file} api={api} big />
              <p className="tf-fname">{single.file.name}</p>
              <p className="tf-fmeta">{sizeText(single.file.size)}</p>
              <button type="button" className="tf-link" onClick={() => { setFiles([]); setStep("select"); }}>Choose a different file</button>
            </>
          ) : (
            <>
              <ul className="tf-grid">
                {files.map((x, i) => (
                  <li key={x.id} className="tf-thumb">
                    <span className="tf-num">{i + 1}</span>
                    <Preview file={x.file} api={api} />
                    <p className="tf-fname" title={x.file.name}>{x.file.name}</p>
                    <p className="tf-fmeta">{sizeText(x.file.size)}</p>
                    <span className="tf-tools">
                      <button type="button" aria-label={`Move ${x.file.name} earlier`} disabled={i === 0} onClick={() => moveFile(i, -1)}>‹</button>
                      <button type="button" aria-label={`Move ${x.file.name} later`} disabled={i === files.length - 1} onClick={() => moveFile(i, 1)}>›</button>
                      <button type="button" aria-label={`Remove ${x.file.name}`} onClick={() => removeFile(x.id)}>×</button>
                    </span>
                  </li>
                ))}
                <li className="tf-thumb tf-addtile">
                  <button type="button" onClick={() => more.current.click()}><span>+</span>Add more files</button>
                  <input ref={more} type="file" accept={tool.accept} multiple hidden
                    onChange={(e) => { addFiles(Array.from(e.target.files)); e.target.value = ""; }} />
                </li>
              </ul>
              {tooFew && <p className="tf-hint">Add at least 2 files to merge.</p>}
            </>
          )}
        </section>

        <aside className="tf-right" aria-label="Options">
          <div className="tf-options">
            {shown.length === 0 && (
              <div className="tf-card is-on tf-info">
                <span className="tf-dot" aria-hidden="true" />
                <span className="tf-card-text"><b>{meta.action}</b><small>{meta.about}</small></span>
              </div>
            )}
            {shown.map((f) => <Field key={f.name} f={f} value={values[f.name]} remote={remote} set={(v) => setValues({ ...values, [f.name]: v })} />)}
          </div>
          <div className="tf-gowrap">
            {error && <p className="tf-error" role="alert">{error}</p>}
            <button type="button" className="tf-go" onClick={run} disabled={missing || tooFew}>
              {meta.action}
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
