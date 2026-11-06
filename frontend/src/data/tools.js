// Everything the home page shows lives here, so copy and tools can change without touching components.
// `to` is the route of an existing tool page. A card without `to` is shown as "Soon".

export const COPY = {
  brand: "BorrowPDF",
  heroTitle: "Every tools will make your PDF task easier",
  heroText:
    "Edit, convert, merge, compress and sign PDFs on any device.All are completely Free and easy to use.",
  heroButton: "Select Files",
  toolsTitle: "Borrow pdf free online Tools",
  searchPlaceholder: "Search for a tool",
  howTitle: "How Borrow PDF Works",
  howText: "Process any PDF in four simple steps. No account and no software to install.",
  trustTitle: "Why Trust Borrow PDF",
  trustedBy: "Trusted By",
};

export const STEPS = [
  {
    title: "Choose a tool",
    text: "Pick the task you need from the menu or the All PDF Tools list, such as Merge, Compress or PDF to Word.",
    hint: "Not sure which one? Search for it by name.",
  },
  {
    title: "Upload your file",
    text: "Select a PDF from your device, or drag and drop it onto the page. Most tools accept several files at once.",
    hint: "Drag in several files at once to save time",
  },
  {
    title: "Set your options",
    text: "Adjust the settings for your task, such as page order, compression level or output format, then press the action button.",
    hint: "Defaults work for most files, so you can skip this step",
  },
  {
    title: "Download the result",
    text: "Your new file is ready in seconds. Download it to your device or copy a secure link to share it.",
    hint: "Download links stay active for 1 hour",
  },
];

// The design leaves this area empty. These points match what the app really does today.
export const TRUST_POINTS = [
  { title: "Files are deleted after processing", text: "Documents are removed from the server as soon as your result is ready." },
  { title: "Scans stay on your phone", text: "The scanner works on your device, so your pages are never uploaded." },
  { title: "No account needed", text: "Open a tool, add your file and download the result." },
];

// Add { name, src } entries here to show logos in the "Trusted By" row. Empty hides the row.
export const TRUSTED_LOGOS = [];

// icon: glyph name from ToolIcon.jsx. color: icon colour.
// group: where the tool appears in the "All Tools" menu. menu: which top menu lists it ("edit" or "convert").
const RED = "#e5383b";
const BLUE = "#2f6fdb";
const SLATE = "#5b6b8c";
const GREEN = "#1e8e4e";
const ORANGE = "#e8590c";
const SKY = "#3a9ad9";

export const TOOLS = [
  { title: "Edit PDF", desc: "Modify pdf or add text, images, pages and more.", icon: "edit", color: RED, to: "edit-pdf", group: "Edit and sign", menu: "edit" },
  { title: "Merge PDF", desc: "Combine multiple PDF files into one organized document.", icon: "merge", color: RED, to: "merge-pdf", group: "Organize" },
  { title: "Compress PDF", desc: "Reduce PDF file size for faster sharing and easier storage.", icon: "compress", color: RED, to: "compress-pdf", group: "Optimize" },
  { title: "PDF to Word", desc: "Convert PDF documents into editable Word files while preserving the original formatting.", icon: "W", color: BLUE, to: "pdf-to-word", group: "Convert", menu: "convert" },

  { title: "Word to PDF", desc: "Convert Word documents into clean PDFs while preserving their original layout and formatting.", icon: "PDF", color: RED, to: "word-to-pdf", group: "Convert", menu: "convert" },
  { title: "PDF to PPT", desc: "Convert PDF documents into PowerPoint presentations for easy editing and presenting.", icon: "P", color: RED, to: "pdf-to-powerpoint", group: "Convert", menu: "convert" },
  { title: "PPT to PDF", desc: "Convert PowerPoint presentations into polished PDFs, ready to share and distribute.", icon: "P", color: ORANGE, to: "powerpoint-to-pdf", group: "Convert", menu: "convert" },
  { title: "PDF to Excel", desc: "Convert PDF files into Excel spreadsheets and extract tables and data from PDFs in few seconds.", icon: "X", color: GREEN, to: "pdf-to-excel", group: "Convert", menu: "convert" },

  { title: "Excel to PDF", desc: "Transform spreadsheets into clear, well-formatted PDFs while preserving tables and data layouts.", icon: "X", color: GREEN, to: "excel-to-pdf", group: "Convert", menu: "convert" },
  { title: "Split PDF", desc: "Separate PDF pages into individual files with precision and complete flexibility.", icon: "split", color: RED, to: "split-pdf", group: "Organize" },
  { title: "PDF to JPG", desc: "Convert PDF pages into high-quality JPG images in seconds", icon: "JPG", color: SKY, to: "pdf-to-jpg", group: "Convert", menu: "convert" },
  { title: "JPG to PDF", desc: "Convert JPG images into PDF documents effortlessly.", icon: "JPG", color: SKY, to: "jpg-to-pdf", group: "Convert", menu: "convert" },

  { title: "Page Numbers", desc: "Add page numbers for a clear, organized document layout.", icon: "A1", color: RED, to: "add-page-numbers", group: "Edit and sign", menu: "edit" },
  { title: "Crop Pages", desc: "Adjust page boundaries to remove unwanted margins and content.", icon: "crop", color: RED, to: "crop-pdf", group: "Edit and sign", menu: "edit" },
  { title: "Add Watermark", desc: "Apply custom text or image watermarks to your PDF pages.", icon: "watermark", color: RED, to: "add-watermark", group: "Edit and sign", menu: "edit" },
  { title: "Convert to PDF", desc: "Convert documents, images, and supported file formats into PDF documents with consistent formatting.", icon: "convert", color: RED, group: "Convert" },

  { title: "Fill & Sign", desc: "Fill PDF fields and complete documents with your signature.", icon: "forms", color: SLATE, to: "fill-pdf-form", group: "Edit and sign", menu: "edit" },
  { title: "Request e-Signature", desc: "Send documents for secure electronic signatures and streamline approvals.", icon: "mail", color: SLATE, group: "Edit and sign" },
  { title: "Add a Signature", desc: "Place your signature on any PDF with precision and ease.", icon: "sign", color: SLATE, to: "sign-pdf", group: "Edit and sign", menu: "edit" },

  { title: "OCR PDF", desc: "Convert scanned PDFs into searchable documents with accurate text recognition.", icon: "OCR", color: RED, to: "ocr-pdf", group: "Optimize" },
  { title: "Delete Pages", desc: "Remove unwanted pages and keep your PDF clean and relevant.", icon: "trash", color: RED, to: "remove-pages", group: "Organize" },
  { title: "Extract Pages", desc: "Select specific pages and save them as a new PDF.", icon: "extract", color: RED, to: "extract-pages", group: "Organize" },
  { title: "Organize PDF", desc: "Manage pages visually to structure your document your way", icon: "organize", color: RED, to: "organize-pdf", group: "Organize" },

  { title: "Add Comments", desc: "Annotate PDFs with comments, notes, and feedback.", icon: "comment", color: RED, group: "Edit and sign" },
  { title: "PDF Forms", desc: "Fill out PDF forms quickly with your information.", icon: "forms", color: BLUE, to: "fill-pdf-form" },
  { title: "HTML to PDF", desc: "Convert HTML files and web pages into clean, shareable PDF documents.", icon: "html", color: RED, to: "html-to-pdf", group: "Convert", menu: "convert" },
  { title: "Rotate PDF", desc: "Rotate pages to the correct orientation for easy reading.", icon: "rotate", color: RED, to: "rotate-pdf", group: "Organize" },

  { title: "Reorder Pages", desc: "Rearrange pages into the exact sequence you need.", icon: "reorder", color: RED, to: "organize-pdf" },
  { title: "Unlock PDF", desc: "Remove password protection from PDFs you’re authorized to access.", icon: "unlock", color: BLUE, to: "unlock-pdf", group: "Security" },
  { title: "Protect PDF", desc: "Secure your PDF with a password to restrict unauthorized access.", icon: "shield", color: BLUE, to: "protect-pdf", group: "Security" },
  { title: "Redact PDF", desc: "Permanently remove sensitive text and information from your document.", icon: "redact", color: BLUE, to: "redact-pdf", group: "Security" },

  { title: "Export PDF", desc: "Export PDF content into supported file formats for greater flexibility and seamless document workflows.", icon: "export", color: RED, group: "Convert" },
  { title: "AI PDF Assistant", desc: "Ask, analyze, and discover essential information from your documents instantly.", icon: "AI", color: BLUE, group: "AI tools" },
  { title: "AI PDF Summarizer", desc: "Transform lengthy documents into concise summaries with key insights and essential information.", icon: "list", color: BLUE, group: "AI tools" },
  { title: "Translate PDF", desc: "Translate PDF documents effortlessly with AI-powered accuracy and multilingual support.", icon: "translate", color: BLUE, group: "AI tools" },

  { title: "Chat with PDF", desc: "Ask questions about your documents and get relevant, AI-powered answers instantly", icon: "AI", color: BLUE, group: "AI tools" },
  { title: "PDF Scanner", desc: "Convert scanned documents and images into clear, shareable PDF files", icon: "scanner", color: BLUE, to: "scan-to-pdf", group: "Edit and sign" },
];

export const GROUP_ORDER = ["Edit and sign", "Convert", "Organize", "Optimize", "Security", "AI tools"];

export const byMenu = (name) => TOOLS.filter((t) => t.menu === name);
// tools without a group (the duplicates of other cards) are left out of the menus
export const byGroup = (name) => TOOLS.filter((t) => t.group === name);
