import { Link, Route, Routes, useLocation, useParams } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import { AuthProvider } from "./auth/AuthContext";
import AuthPage from "./pages/AuthPage";
import SetPassword from "./pages/SetPassword";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import ToolFlow from "./toolflow/ToolFlow";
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
  { name: "separate", label: "Output", type: "select", ui: "cards", default: "false", options: [
    { value: "false", label: "One PDF", desc: "All images in one PDF file" },
    { value: "true", label: "One PDF per image", desc: "Separate PDFs, packed in a ZIP file" },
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
  {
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
  },
  { id: "pdf-to-excel", label: "PDF → Excel", desc: "Pull tables out of a PDF", endpoint: "/convert/pdf-to-excel", accept: ".pdf", out: ".xlsx" },
  {
    id: "pdf-to-powerpoint", label: "PDF → PowerPoint", desc: "Turn pages into slides",
    endpoint: "/convert/pdf-to-powerpoint", accept: ".pdf", out: ".pptx",
    fields: [{ name: "mode", label: "Output type", type: "select", ui: "cards", default: "image", options: [
      { value: "image", label: "Looks identical", desc: "Every slide is a picture of the page (not editable)" },
      { value: "editable", label: "Editable", desc: "Text boxes, shapes and tables you can change" },
    ] }],
  },
  { id: "pdf-to-jpg", label: "PDF → JPG", desc: "Save each page as a JPG image",
    endpoint: "/convert/pdf-to-jpg", accept: ".pdf", out: ".jpg", fields: DPI_FIELD },
  { id: "pdf-to-png", label: "PDF → PNG", desc: "Save each page as a sharp PNG image",
    endpoint: "/convert/pdf-to-png", accept: ".pdf", out: ".png", fields: DPI_FIELD },
  {
    id: "pdf-to-pdfa", label: "PDF → PDF/A", desc: "Archive-ready PDF", suffix: "_pdfa",
    endpoint: "/tools/pdf-to-pdfa", accept: ".pdf", out: ".pdf",
    fields: [{ name: "part", label: "PDF/A version", type: "select", ui: "cards", default: "2", options: [
      { value: "2", label: "PDF/A-2b", desc: "Recommended for most files" },
      { value: "1", label: "PDF/A-1b", desc: "Oldest version, works with the most programs" },
      { value: "3", label: "PDF/A-3b", desc: "Allows other files to be attached" },
    ] }],
  },

  // ---- Organize ----
  { id: "organize-pdf", label: "Organize PDF", desc: "Reorder, rotate, delete and add pages", custom: "organizer" },
  { id: "merge-pdf", label: "Merge PDF", desc: "Combine PDFs into one", endpoint: "/tools/merge-pdf", accept: ".pdf", out: ".pdf", multiple: true, name: "merged" },
  {
    id: "split-pdf", label: "Split PDF", desc: "Cut a PDF into several files", suffix: "_split",
    endpoint: "/tools/split-pdf", accept: ".pdf", out: ".zip",
    fields: [
      { name: "mode", label: "Split by", type: "select", ui: "cards", default: "ranges", options: [
        { value: "ranges", label: "Custom ranges", desc: "For example 1-3, 4-6, 7" },
        { value: "n", label: "Every N pages", desc: "For example every 2 pages" },
        { value: "every", label: "Every page", desc: "One file for each page" },
      ] },
      { name: "value", label: "Ranges (1-3,4-6,7) or N (e.g. 2)", type: "text", placeholder: "e.g. 1-3,4-6,7", hideIf: { mode: "every" } },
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
      { name: "angle", label: "Rotate clockwise", type: "select", ui: "cards", default: "90", options: [
        { value: "90", label: "90° right", desc: "A quarter turn clockwise" },
        { value: "180", label: "180°", desc: "Upside down" },
        { value: "270", label: "90° left", desc: "A quarter turn anticlockwise" },
      ] },
      { name: "pages", label: "Pages (leave empty for all)", type: "text", placeholder: "e.g. 1-3,5" },
    ],
  },

  // ---- Optimize ----
  {
    id: "compress-pdf", label: "Compress PDF", desc: "Make the file smaller", suffix: "_compressed",
    endpoint: "/tools/compress-pdf", accept: ".pdf", out: ".pdf",
    fields: [{ name: "level", label: "Compression level", type: "select", ui: "cards", default: "medium", options: [
      { value: "low", label: "Low", desc: "Best quality, a little smaller" },
      { value: "medium", label: "Medium", desc: "Recommended: good quality, much smaller" },
      { value: "high", label: "High", desc: "Smallest file, lower picture quality" },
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

  // tools with their own editor keep a padded container; the other tools use the new three-step pages
  if (!tool.custom) return <ToolFlow key={tool.id} tool={tool} api={API} />;
  return (
    <div style={{ maxWidth: 1280, margin: "0 auto", padding: "24px 24px 32px", overflowX: "clip" }}>
      {CUSTOM[tool.custom]}
    </div>
  );
}

/* ---------------- App ---------------- */
export default function App() {
  const { pathname } = useLocation();
  const bare = ["/login", "/signup", "/forgot-password", "/reset-password"].includes(pathname);   // these pages have no header
  return (
    <AuthProvider>
      <div style={{ fontFamily: "sans-serif" }}>
        {!bare && <Navbar />}
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/signup" element={<AuthPage mode="signup" />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/account/password" element={<SetPassword />} />
          <Route path="/:toolId" element={<ToolPage />} />
        </Routes>
        {pathname === "/" && <Footer />}
      </div>
    </AuthProvider>
  );
}
