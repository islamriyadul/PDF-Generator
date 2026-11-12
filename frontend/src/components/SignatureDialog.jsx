import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "@fontsource/great-vibes/latin-400.css";
import "@fontsource/dancing-script/latin-400.css";
import "@fontsource/sacramento/latin-400.css";
import "../styles/signature.css";

// The signature / initials window: Full Name, Style (colour and handwriting style), and the tabs Signature (or Initials), Draw and Upload.
const W = 1200;   // size of the drawing area in pixels (it is shown smaller, the picture stays sharp)
const H = 630;
const BASE = 0.6; // the baseline sits at 60% of the height
const COLOURS = ["#000000", "#0b5bd3", "#e5262b", "#8c7774"];
const STYLES = [
  { family: "Great Vibes", size: 210 },
  { family: "Dancing Script", size: 190 },
  { family: "Sacramento", size: 230 },
];
const MAX_IMAGE = 5 * 1024 * 1024;

const initialsOf = (name) => name.trim().split(/\s+/).filter(Boolean).slice(0, 3).map((w) => w[0].toUpperCase()).join("");
const toBlob = (canvas) => new Promise((res) => canvas.toBlob(res, "image/png"));

// cut the empty space around the writing and return a transparent PNG
async function trimmedPng(canvas) {
  const { width, height } = canvas;
  const px = new Uint32Array(canvas.getContext("2d").getImageData(0, 0, width, height).data.buffer);
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      if ((px[row + x] >>> 24) > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
  }
  if (x1 < 0) return null;
  const pad = 6, w = x1 - x0 + 1 + pad * 2, h = y1 - y0 + 1 + pad * 2;
  const out = document.createElement("canvas");
  out.width = w; out.height = h;
  out.getContext("2d").drawImage(canvas, x0 - pad, y0 - pad, w, h, 0, 0, w, h);
  return { blob: await toBlob(out), ar: w / h };
}

export default function SignatureDialog({ kind = "signature", initialName = "", onDone, onClose }) {
  const isInitials = kind === "initials";
  const [name, setName] = useState(initialName);
  const [tab, setTab] = useState("type");          // type | draw | upload
  const [colour, setColour] = useState(COLOURS[0]);
  const [styleIdx, setStyleIdx] = useState(0);
  const [pop, setPop] = useState(false);
  const [bmp, setBmp] = useState(null);
  const [clearWhite, setClearWhite] = useState(true);
  const [msg, setMsg] = useState("");
  const typedRef = useRef(null);
  const padRef = useRef(null);
  const upRef = useRef(null);
  const fileRef = useRef(null);
  const down = useRef(false);
  const text = isInitials ? initialsOf(name) : name.trim();
  const sample = text || (isInitials ? "Your Initials" : "Your Signature");

  // typed writing, drawn on its own canvas so what you see is what is added
  useEffect(() => {
    let alive = true;
    (async () => {
      const st = STYLES[styleIdx];
      try { await document.fonts.load(`100px "${st.family}"`, text || "Ab"); } catch { /* the fallback font is used */ }
      if (!alive) return;
      const ctx = typedRef.current.getContext("2d");
      ctx.clearRect(0, 0, W, H);
      if (!text) return;
      let size = isInitials ? st.size * 1.4 : st.size;
      ctx.font = `${size}px "${st.family}", cursive`;
      const wide = ctx.measureText(text).width;
      if (wide > W * 0.84) { size = (size * W * 0.84) / wide; ctx.font = `${size}px "${st.family}", cursive`; }
      ctx.fillStyle = colour; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      ctx.fillText(text, W / 2, H * BASE - size * 0.05);
    })();
    return () => { alive = false; };
  }, [text, styleIdx, colour, isInitials]);

  // an uploaded picture
  useEffect(() => {
    const ctx = upRef.current.getContext("2d");
    ctx.clearRect(0, 0, W, H);
    if (!bmp) return;
    const k = Math.min((W * 0.7) / bmp.width, (H * 0.5) / bmp.height);
    const w = bmp.width * k, h = bmp.height * k;
    ctx.drawImage(bmp, (W - w) / 2, H * 0.335 - h / 2, w, h);   // the buttons below need room, so it sits a little high
    if (clearWhite) {
      const img = ctx.getImageData(0, 0, W, H);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 235) d[i + 3] = 0;
      ctx.putImageData(img, 0, 0);
    }
  }, [bmp, clearWhite]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const pos = (e) => {
    const r = padRef.current.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
  };
  const start = (e) => {
    down.current = true;
    padRef.current.setPointerCapture(e.pointerId);
    const ctx = padRef.current.getContext("2d");
    const [x, y] = pos(e);
    ctx.strokeStyle = colour; ctx.lineWidth = 6; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 0.01, y); ctx.stroke();
  };
  const move = (e) => {
    if (!down.current) return;
    const ctx = padRef.current.getContext("2d");
    const [x, y] = pos(e);
    ctx.lineTo(x, y); ctx.stroke();
  };
  const clearPad = () => padRef.current.getContext("2d").clearRect(0, 0, W, H);

  const pickFile = async (f) => {
    if (!f) return;
    if (!/^image\/(png|jpeg|webp|gif|bmp)$/.test(f.type)) return setMsg("Please choose a PNG or JPG image");
    if (f.size > MAX_IMAGE) return setMsg("The image is larger than 5 MB");
    try { setBmp(await createImageBitmap(f)); setMsg(""); } catch { setMsg("This image could not be opened"); }
  };

  const finish = async () => {
    const canvas = tab === "type" ? typedRef.current : tab === "draw" ? padRef.current : upRef.current;
    const png = await trimmedPng(canvas);
    if (!png) return setMsg(tab === "type" ? "Type your full name first" : tab === "draw" ? "Draw your " + (isInitials ? "initials" : "signature") + " first" : "Upload an image first");
    onDone(png, name.trim());
  };

  const firstTab = isInitials ? "Initials" : "Signature";
  return createPortal(
    <div className="ep-modal-back" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sg" role="dialog" aria-label={isInitials ? "Add your initials" : "Add your signature"}>
        <button type="button" className="sg-x" aria-label="Close" onClick={onClose}>×</button>

        <div className="sg-top">
          <label className="sg-name">
            <span>Full Name:</span>
            <input autoFocus value={name} maxLength={60} onChange={(e) => { setName(e.target.value); setMsg(""); }} />
          </label>

          <button type="button" className="sg-style" aria-expanded={pop} onClick={() => setPop(!pop)}>
            <i style={{ background: colour }} /> Style
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 9l7 7 7-7" /></svg>
          </button>

          {pop && (
            <div className="sg-pop">
              <b>Colours</b>
              <div className="sg-dots">
                {COLOURS.map((c) => (
                  <button key={c} type="button" className={c === colour ? "is-on" : ""} style={{ background: c }} aria-label={`Colour ${c}`} aria-pressed={c === colour} onClick={() => setColour(c)} />
                ))}
              </div>
              <hr />
              <b>Styles</b>
              {STYLES.map((s, i) => (
                <button key={s.family} type="button" className={"sg-samp" + (i === styleIdx ? " is-on" : "")} aria-pressed={i === styleIdx}
                  style={{ fontFamily: `"${s.family}", cursive`, color: colour }} onClick={() => { setStyleIdx(i); setPop(false); }}>{sample}</button>
              ))}
            </div>
          )}
        </div>

        <div className="sg-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "type"} className={tab === "type" ? "is-on" : ""} onClick={() => setTab("type")}>{firstTab}</button>
          <button type="button" role="tab" aria-selected={tab === "draw"} className={tab === "draw" ? "is-on" : ""} onClick={() => setTab("draw")}>Draw</button>
          <button type="button" role="tab" aria-selected={tab === "upload"} className={tab === "upload" ? "is-on" : ""} onClick={() => setTab("upload")}>Upload</button>
        </div>

        <div className="sg-area" onClick={() => setPop(false)}>
          {tab !== "upload" && <i className="sg-line" />}
          <canvas ref={typedRef} width={W} height={H} hidden={tab !== "type"} />
          <canvas ref={padRef} width={W} height={H} hidden={tab !== "draw"} className="sg-pad" onPointerDown={start} onPointerMove={move}
            onPointerUp={() => (down.current = false)} />
          <canvas ref={upRef} width={W} height={H} hidden={tab !== "upload"} />
          {tab === "type" && !text && <span className="sg-empty">{isInitials ? "Type your full name above, your initials appear here" : "Type your full name above"}</span>}
          {tab === "draw" && <span className="sg-hint">Draw {isInitials ? "your initials" : "your signature"} here</span>}
          {tab === "upload" && (
            <div className={"sg-up " + (bmp ? "sg-up--bottom" : "sg-up--center")}>
              <button type="button" onClick={() => fileRef.current.click()}>{bmp ? "Choose another image" : "Upload an image"}</button>
              <label><input type="checkbox" checked={clearWhite} onChange={(e) => setClearWhite(e.target.checked)} /> Make the white background clear</label>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp" hidden onChange={(e) => { pickFile(e.target.files[0]); e.target.value = ""; }} />
            </div>
          )}
        </div>

        <div className="sg-foot">
          <span className="sg-msg" role="status">{msg}</span>
          {tab === "draw" && <button type="button" className="sg-link" onClick={clearPad}>Clear</button>}
          <button type="button" className="sg-cancel" onClick={onClose}>Cancel</button>
          <button type="button" className="sg-ok" onClick={finish}>Add to page</button>
        </div>
      </div>
    </div>,
    document.body
  );
}
