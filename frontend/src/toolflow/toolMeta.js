// Words used on the tool pages: the page title, the action button and the message on the Download page.
// Each tool has its own text. Tools that are not listed here get a text from their section (see SECTION_TEXT).

const IMG_ZIP = (c) => c.isZip;

export const TOOL_META = {
  // ---- Convert to PDF ----
  "word-to-pdf": { title: "Word to PDF", action: "Convert to PDF", working: "Converting your Word document…",
    about: "Your Word document becomes a PDF that looks the same on every device.",
    done: () => "Your Word document has been successfully converted into a PDF." },
  "powerpoint-to-pdf": { title: "PowerPoint to PDF", action: "Convert to PDF", working: "Converting your presentation…",
    about: "Your slides become a PDF, one page for each slide.",
    done: () => "Your PowerPoint presentation has been successfully converted into a PDF." },
  "excel-to-pdf": { title: "Excel to PDF", action: "Convert to PDF", working: "Converting your spreadsheet…",
    about: "Your spreadsheet becomes a PDF that is easy to share and print.",
    done: () => "Your Excel spreadsheet has been successfully converted into a PDF." },
  "html-to-pdf": { title: "HTML to PDF", action: "Convert to PDF", working: "Converting your web page…",
    about: "Your HTML file becomes a PDF, as it looks in a browser.",
    done: () => "Your HTML file has been successfully converted into a PDF." },
  "jpg-to-pdf": { title: "JPG to PDF", action: "Convert to PDF", working: "Converting your images…",
    done: (c) => IMG_ZIP(c) ? "Your images have been converted. Each image is its own PDF, inside a ZIP file." : "Your JPG images have been successfully converted into a PDF." },
  "png-to-pdf": { title: "PNG to PDF", action: "Convert to PDF", working: "Converting your images…",
    done: (c) => IMG_ZIP(c) ? "Your images have been converted. Each image is its own PDF, inside a ZIP file." : "Your PNG images have been successfully converted into a PDF." },

  // ---- Convert from PDF ----
  "pdf-to-word": { title: "PDF to Word", action: "Convert to Word", working: "Converting your PDF to Word…",
    about: "Your PDF becomes an editable Word document.",
    done: () => "Your PDF file has been successfully converted into an editable Word document." },
  "pdf-to-excel": { title: "PDF to Excel", action: "Convert to Excel", working: "Looking for tables in your PDF…",
    about: "Tables in your PDF are placed in an Excel spreadsheet.",
    done: () => "Your PDF file has been successfully converted into an editable Excel spreadsheet." },
  "pdf-to-powerpoint": { title: "PDF to PowerPoint", action: "Convert to PowerPoint", working: "Converting your PDF to slides…",
    done: () => "Your PDF file has been successfully converted into a PowerPoint presentation." },
  "pdf-to-jpg": { title: "PDF to JPG", action: "Convert to JPG", working: "Saving your pages as images…",
    about: "Every page of your PDF is saved as a JPG image.",
    done: (c) => IMG_ZIP(c) ? "Every page of your PDF has been saved as a JPG image. The images are inside a ZIP file." : "Your PDF page has been successfully saved as a JPG image." },
  "pdf-to-png": { title: "PDF to PNG", action: "Convert to PNG", working: "Saving your pages as images…",
    about: "Every page of your PDF is saved as a sharp PNG image.",
    done: (c) => IMG_ZIP(c) ? "Every page of your PDF has been saved as a PNG image. The images are inside a ZIP file." : "Your PDF page has been successfully saved as a PNG image." },
  "pdf-to-pdfa": { title: "PDF to PDF/A", action: "Convert to PDF/A", working: "Preparing your archive PDF…",
    about: "PDF/A is a version of PDF made for long-term storage.",
    done: () => "Your PDF file has been successfully converted into a PDF/A archive file." },

  // ---- Organize ----
  "merge-pdf": { title: "Merge PDF", action: "Merge PDF", working: "Merging your PDF files…",
    about: "Your PDF files are joined into one document, in the order shown on the left.",
    done: () => "Your PDF files have been successfully merged into one document." },
  "split-pdf": { title: "Split PDF", action: "Split PDF", working: "Splitting your PDF…",
    done: () => "Your PDF has been successfully split. The new files are inside a ZIP file." },
  "extract-pages": { title: "Extract pages", action: "Extract pages", working: "Extracting the pages…",
    about: "Only the pages you choose are kept, in a new PDF.",
    done: () => "The pages you chose have been successfully extracted into a new PDF." },
  "remove-pages": { title: "Remove pages", action: "Remove pages", working: "Removing the pages…",
    about: "The pages you choose are deleted from the PDF.",
    done: () => "The pages you chose have been successfully removed from your PDF." },
  "rotate-pdf": { title: "Rotate PDF", action: "Rotate PDF", working: "Rotating your pages…",
    done: () => "Your PDF pages have been successfully rotated." },
  "organize-pdf": { title: "Organize PDF", action: "Organize PDF",
    done: () => "Your PDF pages have been successfully organized." },

  // ---- Optimize ----
  "compress-pdf": { title: "Compress PDF", action: "Compress PDF", working: "Compressing your PDF…",
    done: (c) => {
      const a = c.inSize, b = c.outSize;
      if (!a || !b) return "Your PDF has been compressed.";
      const pct = Math.round((1 - b / a) * 100);
      return pct > 0
        ? `Your PDF has been successfully compressed from ${fmtSize(a)} to ${fmtSize(b)}, which is ${pct}% smaller.`
        : "Your PDF could not get any smaller. It is probably already well compressed, so this file is about the same size.";
    } },
  "ocr-pdf": { title: "OCR PDF", action: "Run OCR", working: "Reading the text in your PDF…",
    about: "OCR reads the text in scanned pages, so you can search and copy it.",
    done: () => "Your PDF has been successfully processed. You can now search and copy its text." },
  "repair-pdf": { title: "Repair PDF", action: "Repair PDF", working: "Trying to repair your PDF…",
    about: "We try to fix a damaged PDF so that it opens again.",
    done: () => "Your PDF has been successfully repaired." },

  // ---- Security ----
  "protect-pdf": { title: "Protect PDF", action: "Protect PDF", working: "Adding your password…",
    done: () => "Your PDF has been successfully protected with a password." },
  "unlock-pdf": { title: "Unlock PDF", action: "Unlock PDF", working: "Removing the password…",
    done: () => "The password has been successfully removed from your PDF." },
  "redact-pdf": { title: "Redact PDF", action: "Redact PDF",
    done: () => "The text you chose has been permanently removed from your PDF." },

  // ---- Edit ----
  "flatten-pdf": { title: "Flatten PDF form", action: "Flatten form", working: "Flattening your form…",
    about: "Form answers become part of the page, so nobody can change them.",
    done: () => "Your PDF form has been successfully flattened. The answers can no longer be changed." },
  "add-page-numbers": { title: "Add page numbers", action: "Add page numbers", working: "Adding page numbers…",
    done: () => "Page numbers have been successfully added to your PDF." },
  "add-watermark": { title: "Add watermark", action: "Add watermark", working: "Adding your watermark…",
    done: () => "Your watermark has been successfully added to your PDF." },
  "sign-pdf": { title: "Sign PDF", action: "Sign PDF", done: () => "Your PDF has been successfully signed." },
  "crop-pdf": { title: "Crop PDF", action: "Crop PDF", done: () => "Your PDF has been successfully cropped." },
  "fill-pdf-form": { title: "Fill PDF form", action: "Fill PDF form", done: () => "Your PDF form has been successfully filled." },
};

// Used when a tool has no text of its own, so a new tool still gets a sensible page.
const SECTION_TEXT = {
  convert: { working: "Converting your file…", done: "Your file has been successfully converted." },
  organize: { working: "Working on your pages…", done: "Your PDF has been successfully updated." },
  optimize: { working: "Working on your PDF…", done: "Your PDF has been successfully optimised." },
  security: { working: "Working on your PDF…", done: "Your PDF has been successfully updated." },
  edit: { working: "Working on your PDF…", done: "Your PDF has been successfully edited." },
};
const SECTION_OF = (id) =>
  /-to-|^pdf-to/.test(id) ? "convert"
  : /merge|split|extract|remove|rotate|organize/.test(id) ? "organize"
  : /compress|ocr|repair/.test(id) ? "optimize"
  : /protect|unlock|redact/.test(id) ? "security"
  : "edit";

export const fmtSize = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export function metaFor(tool) {
  const own = TOOL_META[tool.id] || {};
  const sec = SECTION_TEXT[SECTION_OF(tool.id)];
  const title = own.title || tool.label.replace("→", "to");
  return {
    title,
    action: own.action || title,
    working: own.working || sec.working,
    about: own.about || tool.desc,
    done: (ctx) => (own.done ? own.done(ctx) : sec.done),
  };
}
