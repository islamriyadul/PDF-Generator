// Icons for the tool cards.
// 1) If src/assets/icons/<slug>.svg or <slug>.png exists, that exact file is shown (SVG wins over PNG).
// 2) Otherwise a simple drawn icon is used, so a missing file never breaks the page.
// The slug is the card title in lowercase with dashes, e.g. "Excel to PDF" -> excel-to-pdf.png

// Vite loads every icon file in the folder at build time and gives back its URL.
const pngs = import.meta.glob("../assets/icons/*.png", { eager: true, query: "?url", import: "default" });
const svgs = import.meta.glob("../assets/icons/*.svg", { eager: true, query: "?url", import: "default" });
const toMap = (files) =>
  Object.fromEntries(Object.entries(files).map(([path, url]) => [path.split("/").pop().replace(/\.(png|svg)$/, ""), url]));
const exported = { ...toMap(pngs), ...toMap(svgs) };

export const iconSlug = (title) =>
  String(title).toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const label = (text, size = 8) => (
  <>
    <rect x="3" y="4" width="18" height="16" rx="3" />
    <text x="12" y="15.2" textAnchor="middle" fontSize={size} fontWeight="700" fill="currentColor"
      stroke="none" fontFamily="Inter, Arial, sans-serif">{text}</text>
  </>
);

const GLYPHS = {
  edit: <><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></>,
  merge: <><path d="M3 6l5 6-5 6" /><path d="M21 6l-5 6 5 6" /><path d="M9 12h6" /></>,
  compress: <path d="M9 3v5H4M15 3v5h5M9 21v-5H4M15 21v-5h5" />,
  split: <><path d="M12 3v18" /><path d="M6 8l-3 4 3 4M18 8l3 4-3 4" /></>,
  crop: <path d="M6 2v16h16M2 6h16v16" />,
  watermark: <path d="M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z" />,
  convert: <path d="M20 7a8 8 0 00-14-2M4 4v4h4M4 17a8 8 0 0014 2M20 20v-4h-4" />,
  sign: <><path d="M4 20h16" /><path d="M6 16l9-9 3 3-9 9H6v-3z" /></>,
  mail: <><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 7l9 7 9-7" /></>,
  trash: <path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13" />,
  extract: <path d="M12 3v12M7 10l5 5 5-5M4 20h16" />,
  organize: <><rect x="4" y="4" width="7" height="7" rx="1" /><rect x="13" y="4" width="7" height="7" rx="1" /><rect x="4" y="13" width="7" height="7" rx="1" /><rect x="13" y="13" width="7" height="7" rx="1" /></>,
  comment: <path d="M4 5h16v11H9l-5 4V5z" />,
  forms: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></>,
  rotate: <path d="M20 12a8 8 0 11-3-6.2M20 4v5h-5" />,
  reorder: <path d="M8 4v16M4 16l4 4 4-4M16 20V4M12 8l4-4 4 4" />,
  unlock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 017-2" /></>,
  shield: <><path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6l8-3z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></>,
  redact: <><rect x="4" y="3" width="16" height="18" rx="2" /><rect x="7" y="10" width="10" height="4" fill="currentColor" /></>,
  export: <path d="M12 15V4M8 8l4-4 4 4M5 14v6h14v-6" />,
  list: <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />,
  translate: label("文A", 7.5),
  scanner: <><path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4" /><path d="M4 12h16" /></>,
  html: label("</>", 8),
  W: label("W", 10), X: label("X", 10), P: label("P", 10),
  PDF: label("PDF", 6.5), JPG: label("JPG", 6.5), OCR: label("OCR", 6.5),
  A1: label("A1", 8), AI: label("AI", 8),
};

export default function ToolIcon({ name, title, color = "currentColor", size = 28 }) {
  const url = title ? exported[iconSlug(title)] : undefined;
  if (url) {
    return <img className="bp-icon" src={url} width={size} height={size} alt="" aria-hidden="true" loading="lazy" />;
  }
  return (
    <svg className="bp-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color}
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"
      style={{ color }}>
      {GLYPHS[name] || GLYPHS.PDF}
    </svg>
  );
}
