import { useEffect, useRef, useState } from "react";
import { Link, Route, Routes, useLocation, useParams } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import FileDrop from "./components/FileDrop";
import HomePage from "./pages/Home";
import Organizer from "./Organizer";
import SignPdf from "./SignPdf";
import Comparer from "./Comparer";
import Redactor from "./Redactor";
import Cropper from "./Cropper";
import EditPdf from "./EditPdf";
import FormFiller from "./FormFiller";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

const IMAGE_PDF_FIELDS = [
  { name: "size", label: "Page size", type: "select", default: "a4", options: [
    { value: "a4", label: "A4" },
    { value: "letter", label: "US Letter" },
    { value: "fit", label: "Same size as the image" },
  ] },
  { name: "orientation", label: "Orientation", type: "select", default: "auto", options: [
    { value: "auto", label: "Automatic" },
    { value: "portrait", label: "Portrait" },
    { value: "landscape", label: "Landscape" },
  ] },
  { name: "margin", label: "Margin", type: "select", default: "small", options: [
    { value: "none", label: "None" },
    { value: "small", label: "Small" },
    { value: "big", label: "Big" },
  ] },
  { name: "separate", label: "Output", type: "select", default: "false", options: [
    { value: "false", label: "One PDF with all images" },
    { value: "true", label: "One PDF per image (ZIP)" },
  ] },
];

const DPI_FIELD = [
  { name: "dpi", label: "Quality", type: "select", default: "150", unit: " DPI", options: ["72", "150", "200"] },
];

// Tool pages. The home page cards link to these ids.
const TOOLS = [
  // ---- Convert ----
  { id: "word-to-pdf", label: "Word → PDF", desc: "Turn .docx files into PDF", endpoint: "/convert/word-to-pdf", accept: ".docx,.doc", out: ".pdf" },
  { id: "powerpoint-to-pdf", label: "PowerPoint → PDF", desc: "Turn slides into PDF", endpoint: "/convert/powerpoint-to-pdf", accept: ".pptx,.ppt", out: ".pdf" },
  { id: "excel-to-pdf", label: "Excel → PDF", desc: "Turn spreadsheets into PDF", endpoint: "/convert/excel-to-pdf", accept: ".xlsx,.xls", out: ".pdf" },
  { id: "html-to-pdf", label: "HTML → PDF", desc: "Turn an HTML file into PDF", endpoint: "/convert/html-to-pdf", accept: ".html,.htm", out: ".pdf" },
  { id: "jpg-to-pdf", label: "JPG → PDF", desc: "Turn JPG images into PDF",
    endpoint: "/tools/image-to-pdf", accept: ".jpg,.jpeg", out: ".pdf", multiple: true, name: "images", fields: IMAGE_PDF_FIELDS },
  { id: "png-to-pdf", label: "PNG → PDF", desc: "Turn PNG images into PDF",
    endpoint: "/tools/image-to-pdf", accept: ".png", out: ".pdf", multiple: true, name: "images", fields: IMAGE_PDF_FIELDS },
  { id: "pdf-to-word", label: "PDF → Word", desc: "Edit your PDF in Word", endpoint: "/convert/pdf-to-word", accept: ".pdf", out: ".docx" },
  { id: "pdf-to-excel", label: "PDF → Excel", desc: "Pull tables out of a PDF", endpoint: "/convert/pdf-to-excel", accept: ".pdf", out: ".xlsx" },
  {
    id: "pdf-to-powerpoint", label: "PDF → PowerPoint", desc: "Turn pages into slides",
    endpoint: "/convert/pdf-to-powerpoint", accept: ".pdf", out: ".pptx",
    fields: [{ name: "mode", label: "Output type", type: "select", default: "image", options: [
      { value: "image", label: "Looks identical (not editable)" },
      { value: "editable", label: "Editable (text boxes, shapes, tables)" },
    ] }],
  },
  { id: "pdf-to-jpg", label: "PDF → JPG", desc: "Save each page as a JPG image",
    endpoint: "/convert/pdf-to-jpg", accept: ".pdf", out: ".jpg", fields: DPI_FIELD },
  { id: "pdf-to-png", label: "PDF → PNG", desc: "Save each page as a sharp PNG image",
    endpoint: "/convert/pdf-to-png", accept: ".pdf", out: ".png", fields: DPI_FIELD },
  {
    id: "pdf-to-pdfa", label: "PDF → PDF/A", desc: "Archive-ready PDF", suffix: "_pdfa",
    endpoint: "/tools/pdf-to-pdfa", accept: ".pdf", out: ".pdf",
    fields: [{ name: "part", label: "PDF/A version", type: "select", default: "2", options: [
      { value: "2", label: "PDF/A-2b (recommended)" },
      { value: "1", label: "PDF/A-1b (oldest, most compatible)" },
      { value: "3", label: "PDF/A-3b (allows attachments)" },
    ] }],
  },

  // ---- Organize ----
  { id: "organize-pdf", label: "Organize PDF", desc: "Reorder, rotate, delete and add pages", custom: "organizer" },
  { id: "merge-pdf", label: "Merge PDF", desc: "Combine PDFs into one", endpoint: "/tools/merge-pdf", accept: ".pdf", out: ".pdf", multiple: true, name: "merged" },
  {
    id: "split-pdf", label: "Split PDF", desc: "Cut a PDF into several files", suffix: "_split",
    endpoint: "/tools/split-pdf", accept: ".pdf", out: ".zip",
    fields: [
      { name: "mode", label: "Split by", type: "select", default: "ranges", options: [
        { value: "ranges", label: "Custom ranges" },
        { value: "n", label: "Every N pages" },
        { value: "every", label: "Every page" },
      ] },
      { name: "value", label: "Ranges (1-3,4-6,7) or N (e.g. 2)", type: "text", placeholder: "e.g. 1-3,4-6,7" },
    ],
  },
  {
    id: "extract-pages", label: "Extract pages", desc: "Keep only the pages you pick", suffix: "_pages",
    endpoint: "/tools/extract-pages", accept: ".pdf", out: ".pdf",
    fields: [{ name: "pages", label: "Pages", type: "text", placeholder: "e.g. 1-3,5", required: true }],
  },
  {
    id: "remove-pages", label: "Remove pages", desc: "Delete pages you don't need", suffix: "_edited",
    endpoint: "/tools/remove-pages", accept: ".pdf", out: ".pdf",
    fields: [{ name: "pages", label: "Pages to remove", type: "text", placeholder: "e.g. 2,5-7", required: true }],
  },
  {
    id: "rotate-pdf", label: "Rotate PDF", desc: "Turn pages clockwise", suffix: "_rotated",
    endpoint: "/tools/rotate-pdf", accept: ".pdf", out: ".pdf",
    fields: [
      { name: "angle", label: "Rotate clockwise", type: "select", default: "90", unit: "°", options: ["90", "180", "270"] },
      { name: "pages", label: "Pages (leave empty for all)", type: "text", placeholder: "e.g. 1-3,5" },
    ],
  },

  // ---- Optimize ----
  {
    id: "compress-pdf", label: "Compress PDF", desc: "Make the file smaller", suffix: "_compressed",
    endpoint: "/tools/compress-pdf", accept: ".pdf", out: ".pdf",
    fields: [{ name: "level", label: "Compression", type: "select", default: "medium", options: [
      { value: "low", label: "Low (best quality)" },
      { value: "medium", label: "Medium (recommended)" },
      { value: "high", label: "High (smallest file)" },
    ] }],
  },
  {
    id: "ocr-pdf", label: "OCR PDF", desc: "Make scanned PDFs searchable", suffix: "_ocr",
    endpoint: "/tools/ocr-pdf", accept: ".pdf", out: ".pdf",
    fields: [{ name: "lang", label: "Document language", type: "select", default: "eng",
      optionsUrl: "/tools/ocr-languages", options: [{ value: "eng", label: "English" }] }],
  },
  { id: "repair-pdf", label: "Repair PDF", desc: "Fix a damaged PDF", suffix: "_repaired", endpoint: "/tools/repair-pdf", accept: ".pdf", out: ".pdf" },

  // ---- Security ----
  {
    id: "protect-pdf", label: "Protect PDF", desc: "Add a password", suffix: "_protected",
    endpoint: "/tools/protect-pdf", accept: ".pdf", out: ".pdf",
    fields: [{ name: "password", label: "Set a password", type: "password", required: true }],
  },
  {
    id: "unlock-pdf", label: "Unlock PDF", desc: "Remove a password you know", suffix: "_unlocked",
    endpoint: "/tools/unlock-pdf", accept: ".pdf", out: ".pdf",
    fields: [{ name: "password", label: "Current password", type: "password", required: true }],
  },
  { id: "redact-pdf", label: "Redact PDF", desc: "Permanently black out sensitive text", custom: "redact" },

  // ---- Edit ----
  { id: "sign-pdf", label: "Sign PDF", desc: "Draw, type or upload your signature", custom: "sign" },
  { id: "compare-pdf", label: "Compare PDF", desc: "See what changed between two files", custom: "compare" },
  { id: "crop-pdf", label: "Crop PDF", desc: "Trim margins or cut out an area", custom: "crop" },
  { id: "e-sign", label: "e-Sign", desc: "Sign a PDF yourself", custom: "esign" },
  { id: "edit-pdf", label: "Edit PDF", desc: "Add text, edit text, shapes and highlights", custom: "edit" },
  { id: "fill-pdf-form", label: "Fill PDF form", desc: "Fill in the fields of a PDF form", custom: "fillform" },
  { id: "flatten-pdf", label: "Flatten PDF form", desc: "Lock form answers into the page", suffix: "_flattened",
    endpoint: "/tools/flatten-pdf", accept: ".pdf", out: ".pdf" },
  {
    id: "add-page-numbers", label: "Add page numbers", desc: "Number the pages of your PDF", suffix: "_numbered",
    endpoint: "/tools/add-page-numbers", accept: ".pdf", out: ".pdf",
    fields: [
      { name: "position", label: "Position", type: "select", default: "bc", options: [
        { value: "bc", label: "Bottom centre" },
        { value: "br", label: "Bottom right" },
        { value: "bl", label: "Bottom left" },
        { value: "tc", label: "Top centre" },
        { value: "tr", label: "Top right" },
        { value: "tl", label: "Top left" },
      ] },
      { name: "fmt", label: "Format", type: "select", default: "n", options: [
        { value: "n", label: "1, 2, 3" },
        { value: "page_n", label: "Page 1, Page 2" },
        { value: "n_of_t", label: "1 / 10, 2 / 10" },
        { value: "page_n_of_t", label: "Page 1 of 10" },
      ] },
      { name: "start", label: "Start number", type: "text", default: "1" },
      { name: "size", label: "Font size", type: "select", default: "11", unit: " pt", options: ["8", "9", "10", "11", "12", "14", "16", "20"] },
      { name: "margin", label: "Distance from the edge", type: "select", default: "36", unit: " pt", options: ["20", "36", "54", "72"] },
      { name: "color", label: "Colour", type: "color", default: "#000000" },
      { name: "pages", label: "Only these pages (leave empty for all)", type: "text", placeholder: "e.g. 2-10" },
    ],
  },
  {
    id: "add-watermark", label: "Add watermark", desc: "Stamp text across your pages", suffix: "_watermarked",
    endpoint: "/tools/add-watermark", accept: ".pdf", out: ".pdf",
    fields: [
      { name: "text", label: "Watermark text", type: "text", placeholder: "e.g. CONFIDENTIAL", required: true },
      { name: "size", label: "Font size", type: "select", default: "64", unit: " pt", options: ["24", "36", "48", "64", "80", "110"] },
      { name: "color", label: "Colour", type: "color", default: "#888888" },
      { name: "opacity", label: "Opacity", type: "select", default: "30", unit: " %", options: ["10", "20", "30", "50", "70", "100"] },
      { name: "angle", label: "Angle", type: "select", default: "45", options: [
        { value: "0", label: "Horizontal" },
        { value: "45", label: "Diagonal (up)" },
        { value: "-45", label: "Diagonal (down)" },
      ] },
      { name: "layout", label: "Layout", type: "select", default: "center", options: [
        { value: "center", label: "One in the centre" },
        { value: "tile", label: "Repeated across the page" },
      ] },
      { name: "position", label: "Place it", type: "select", default: "over", options: [
        { value: "over", label: "Over the content" },
        { value: "behind", label: "Behind the content" },
      ] },
      { name: "pages", label: "Only these pages (leave empty for all)", type: "text", placeholder: "e.g. 1-3,5" },
    ],
  },
];

const initialValues = (tool) =>
  Object.fromEntries((tool.fields || []).map((f) => [f.name, f.default || ""]));

/* ---------------- Generic tool form ---------------- */
function ToolForm({ tool }) {
  const [files, setFiles] = useState([]);
  const [values, setValues] = useState(initialValues(tool));
  const [remote, setRemote] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const more = useRef(null);

  useEffect(() => {
    (tool.fields || []).forEach((f) => {
      if (!f.optionsUrl) return;
      fetch(`${API}${f.optionsUrl}`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((list) => {
          if (Array.isArray(list) && list.length) setRemote((p) => ({ ...p, [f.name]: list }));
        })
        .catch(() => {}); // keep the built-in options if the request fails
    });
  }, [tool]);

  const handleRun = async () => {
    setLoading(true);
    setError("");
    try {
      const body = new FormData();
      files.forEach((f) => body.append(tool.multiple ? "files" : "file", f));
      (tool.fields || []).forEach((f) => body.append(f.name, values[f.name]));

      const res = await fetch(`${API}${tool.endpoint}`, { method: "POST", body });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(typeof data.detail === "string" ? data.detail : "Request failed");
      }
      const blob = await res.blob();
      const base = tool.name || files[0].name.replace(/\.[^.]+$/, "") + (tool.suffix || "");
      const ext =
        ["pdf-to-jpg", "pdf-to-png"].includes(tool.id) ? (blob.type.includes("zip") ? ".zip" : tool.out)
        : tool.endpoint === "/tools/image-to-pdf" ? (values.separate === "true" ? ".zip" : ".pdf")
        : tool.out;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = base + ext;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const missing = (tool.fields || []).some((f) => f.required && !values[f.name].trim());
  const disabled = !files.length || loading || missing;

  if (!files.length) {
    return <FileDrop accept={tool.accept} multiple={tool.multiple} onFiles={setFiles} hint="Max 20 MB per file" />;
  }

  return (
    <div className="fd-card">
      <h2 className="fd-title">{tool.label}</h2>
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

      {(tool.fields || []).map((f) => {
        const options = f.optionsUrl ? remote[f.name] || f.options : f.options;
        return (
          <label key={f.name} className="fd-field">
            {f.label}
            <br />
            {f.type === "select" ? (
              <select value={values[f.name]}
                onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}>
                {options.map((o) => {
                  const v = typeof o === "string" ? o : o.value;
                  const l = typeof o === "string" ? v + (f.unit || "") : o.label;
                  return <option key={v} value={v}>{l}</option>;
                })}
              </select>
            ) : (
              <input type={f.type} placeholder={f.placeholder} value={values[f.name]}
                onChange={(e) => setValues({ ...values, [f.name]: e.target.value })} />
            )}
          </label>
        );
      })}

      <button className="fd-run" onClick={handleRun} disabled={disabled}>
        {loading ? "Working..." : "Run & Download"}
      </button>
      {error && <p className="fd-error">{error}</p>}
    </div>
  );
}

/* ---------------- Tool page (one URL per tool) ---------------- */
function ToolPage() {
  const { toolId } = useParams();
  const tool = TOOLS.find((t) => t.id === toolId);

  if (!tool) {
    return (
      <div style={{ maxWidth: 560, margin: "40px auto", textAlign: "center" }}>
        <h2>Tool not found</h2>
        <Link to="/">← Back to all tools</Link>
      </div>
    );
  }

  const CUSTOM = {
    organizer: <Organizer />, sign: <SignPdf />, compare: <Comparer />, redact: <Redactor />,
    crop: <Cropper />, edit: <EditPdf />, esign: <EditPdf mode="sign" />, fillform: <FormFiller />,
  };

  return (
    <div style={{ maxWidth: 1280, margin: "0 auto", padding: "24px 24px 32px" }}>
      {tool.custom ? CUSTOM[tool.custom] : <ToolForm key={tool.id} tool={tool} />}
    </div>
  );
}

/* ---------------- App ---------------- */
export default function App() {
  const { pathname } = useLocation();
  return (
    <div style={{ fontFamily: "sans-serif" }}>
      <Navbar />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/:toolId" element={<ToolPage />} />
      </Routes>
      {pathname === "/" && <Footer />}
    </div>
  );
}
