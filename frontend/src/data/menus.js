// Menu content for the top navigation (Edit, Convert, All Tools).
// label = text shown. to = tool route (no "to" = shows "Soon"). icon = icon title, matched to a file in src/assets/icons.
const I = (label, to, icon = label) => ({ label, to, icon });

const ORGANIZE = [
  I("Merge PDF", "merge-pdf"),
  I("Split PDF", "split-pdf"),
  I("Organize PDF", "organize-pdf"),
  I("Delete Pages", "remove-pages"),
  I("Extract Pages", "extract-pages"),
  I("Rotate PDF", "rotate-pdf"),
  I("Reorder Pages", "organize-pdf"),
];

const TO_PDF = [
  I("Word to PDF", "word-to-pdf"),
  I("PPT to PDF", "powerpoint-to-pdf"),
  I("Excel to PDF", "excel-to-pdf"),
  I("JPG to PDF", "jpg-to-pdf"),
  I("PNG to PDF", "png-to-pdf"),
  I("HTML to PDF", "html-to-pdf"),
  I("Convert to PDF"),
  I("OCR PDF", "ocr-pdf"),
];

const FROM_PDF = [
  I("PDF to Word", "pdf-to-word"),
  I("PDF to PPT", "pdf-to-powerpoint"),
  I("PDF to Excel", "pdf-to-excel"),
  I("PDF to JPG", "pdf-to-jpg"),
  I("PDF to PNG", "pdf-to-png"),
  I("Export PDF"),
];

const COMPRESS = [I("Compress PDF", "compress-pdf")];

const EDIT = [
  I("Edit PDF", "edit-pdf"),
  I("Add Comments"),
  I("Crop Pages", "crop-pdf"),
  I("Add Page Numbers", "add-page-numbers", "Page Numbers"),
  I("Add Watermark", "add-watermark"),
  I("PDF Forms Filler", "fill-pdf-form", "PDF Forms"),
  I("Share PDF"),
];

const SECURITY = [
  I("Unlock PDF", "unlock-pdf"),
  I("Protect PDF", "protect-pdf"),
  I("Redact PDF", "redact-pdf"),
];

const ESIGN = [I("Request e-Signature", "e-sign")];

const AI = [
  I("Translate PDF"),
  I("AI PDF Summarizer"),
  I("Chat with PDF"),
];

// Convert menu
export const CONVERT_MENU = [
  { title: "Convert to PDF", items: TO_PDF },
  { title: "Convert from PDF", items: FROM_PDF },
  { title: "Compress", items: COMPRESS },
];

// Edit menu
export const EDIT_MENU = [
  { title: "Organize a PDF", items: ORGANIZE },
  { title: "Edit a PDF", items: EDIT },
  { title: "PDF Security", items: SECURITY },
];

// All Tools menu (7 columns, Compress sits under Organize)
export const ALL_MENU = [
  { title: "Organize a PDF", items: [...ORGANIZE, ...COMPRESS] },
  { title: "Convert to PDF", items: TO_PDF },
  { title: "Convert from PDF", items: FROM_PDF },
  { title: "Edit a PDF", items: EDIT },
  { title: "PDF Security", items: SECURITY },
  { title: "E-Sign", items: ESIGN },
  { title: "AI Assistant", items: AI },
];
