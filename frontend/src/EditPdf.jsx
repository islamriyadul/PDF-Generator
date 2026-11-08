import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import FileDrop from "./components/FileDrop";
import "./styles/editor.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";
const MAX_FILE = 20 * 1024 * 1024;
const MAX_IMAGE = 5 * 1024 * 1024;
const MAX_PAGES_OUT = 40;
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
const PAGE_BASE = 760; // page width in pixels at 100% zoom

const HINTS = {
  select: "Click an item to select it. Drag to move, use the corner handle to resize, Delete removes it.",
  hand: "Drag the page to move around.",
  edit: "Click a line of text to change it, or click or drag on an empty place to add new text.",
  whiteout: "Drag to cover an area with white (the text under it is removed).",
  highlight: "Drag over the page to highlight it.",
  rect: "Drag to draw a rectangle.",
  ellipse: "Drag to draw an ellipse.",
  line: "Drag to draw a line.",
  arrow: "Drag to draw an arrow.",
  check: "Click or drag to add a checkmark.",
  cross: "Click or drag to add a cross.",
  draw: "Draw freehand on the page.",
  redact: "Drag over what you want to remove for good. Text and images under the black box are deleted from the PDF.",
  crop: "Drag the area of the page you want to keep.",
  note: "Click where you want the comment, then type it.",
};
const BOX_TYPES = ["text", "replace", "whiteout", "highlight", "rect", "ellipse", "image", "redact", "note"];
const SHAPES = ["rect", "ellipse", "line", "draw"];
const SHAPE_TOOLS = ["rect", "ellipse", "line", "arrow", "check", "cross"];
const SVG_TYPES = ["line", "draw", "arrow", "check", "cross"];
const SHAPE_MENU = [["rect", "Rectangle"], ["ellipse", "Ellipse"], ["line", "Line"], ["arrow", "Arrow"], ["check", "Checkmark"], ["cross", "Cross"]];
const ZOOMS = [50, 75, 100, 125, 150, 200];
const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 72];
const LHS = [1, 1.15, 1.2, 1.5, 2, 2.5];
const HSS = [0.8, 0.9, 1, 1.1, 1.2, 1.5, 2];
const LSS = [-0.02, 0, 0.02, 0.04, 0.06, 0.1];
const NUM_STYLES = [["1.", "1. 2. 3."], ["1)", "1) 2) 3)"], ["a.", "a. b. c."]];
const BUL_STYLES = [["•", "• Bullet"], ["–", "– Dash"], ["*", "* Star"]];
const MARK = /^(\s*)(?:•|–|\*|\d+[.)]|[a-z][.)])\s/;

// Icons (simple line icons, 24 x 24)
const ICONS = {
  cursor: "M6 3l12 8-5.5 1.5L10 18z",
  hand: "M8 13V6.5a1.5 1.5 0 013 0V11m0-5.5a1.5 1.5 0 013 0V11m0-4a1.5 1.5 0 013 0v7c0 4-2.5 7-6.5 7-3 0-4.5-1.5-6-4L4.5 14a1.5 1.5 0 012.3-1.8L8 13.5",
  pencil: "M5 16l-1 4 4-1L19 8a2.1 2.1 0 00-3-3zM14 7l3 3M4 22h16",
  marker: "M4 20l1.2-4.2L16 5l3 3L8.2 18.8zM13.5 7.5l3 3",
  shapes: "M3 3h9v9H3zM17 13a4 4 0 100 8 4 4 0 000-8z",
  edittext: "M4 4h16v16H4zM8 8h8M12 8v9M10 17h4",
  addtext: "M4 7V4h12v3M10 4v12M8 16h4M18 14v6M15 17h6",
  image: "M4 8h12M4 8v12h14v-8M4 18l4-4 3 3 3-3 4 4M17 3v6M14 6h6",
  brush: "M14 5l5 5-8 8-5-1 1-5zM5 21h6",
  eraser: "M7 20h13M5 15l9-9a2 2 0 013 0l3 3a2 2 0 010 3l-8 8H9z",
  left: "M4 6h16M4 10h10M4 14h16M4 18h10",
  center: "M4 6h16M7 10h10M4 14h16M7 18h10",
  right: "M4 6h16M10 10h10M4 14h16M10 18h10",
  justify: "M4 6h16M4 10h16M4 14h16M4 18h16",
  listnum: "M10 6h10M10 12h10M10 18h10M4.5 4.5l1-.5V8M4 11.5h2L4 14h2M4 17h2v1.5H4.5M4.5 18.5H6V20H4",
  listbul: "M10 6h10M10 12h10M10 18h10M5 6h.01M5 12h.01M5 18h.01",
  spacing: "M7 4v16M4 7l3-3 3 3M4 17l3 3 3-3M14 6h6M14 12h6M14 18h6",
  indent: "M4 6h16M10 10h10M10 14h10M4 18h16M4 9l3 3-3 3",
  pennib: "M12 3l6 9-6 9-6-9zM12 8.5v4M12 14v.01",
  stamp: "M9 5a3 3 0 106 0 3 3 0 00-6 0M10 8l-1 6h6l-1-6M4 17h13M4 21h13M20 14v5M17.5 16.5h5",
  parspace: "M10 4v9M7 7l3-3 3 3M10 13h.01M16 6h5M16 12h5M4 20h17M4 17h17",
  note: "M5 4h12v8M5 4v16h8M8 8h6M8 12h4M17 15v6M14 18h6",
  redact: "M4 6h16M4 18h9M6 11h12v4H6z",
  crop: "M7 3v14h14M3 7h14v14",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  checker: "M4 4h4v4H4zM12 4h4v4h-4zM8 8h4v4H8zM16 8h4v4h-4zM4 12h4v4H4zM12 12h4v4h-4zM8 16h4v4H8zM16 16h4v4h-4z",
  zoomin: "M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4M8 11h6M11 8v6",
  zoomout: "M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4M8 11h6",
  undo: "M9 6L4 11l5 5M4 11h9a5 5 0 010 10h-3",
  redo: "M15 6l5 5-5 5M20 11h-9a5 5 0 000 10h3",
  search: "M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6",
  chev: "M6 9l6 6 6-6",
  close: "M6 6l12 12M18 6L6 18",
  download: "M12 4v11M7 10l5 5 5-5M5 20h14",
  pages: "M5 4h14v16H5zM9 9h6M9 13h6",
  pgleft: "M15 6l-6 6 6 6",
  pgright: "M9 6l6 6-6 6",
  copy: "M8 8h11v12H8zM5 16V4h11",
  rotl: "M4 4v6h6M5.6 15a8 8 0 100-6",
  rotr: "M20 4v6h-6M18.4 15a8 8 0 110-6",
  plus: "M12 5v14M5 12h14",
  rect: "M4 6h16v12H4z",
  ellipse: "M12 5a8 7 0 100 14 8 7 0 000-14z",
  line: "M5 19L19 5",
  arrow: "M5 19L19 5M10 5h9v9",
  check: "M5 12l5 5 9-10",
  cross: "M6 6l12 12M18 6L6 18",
};
// icons taken from the design file (traced to vector shapes): w and h are the design size in pixels
const TRACED = {
  edittext: { w: 33.0, h: 32.9, d: "M0.3 32.7C0.2 32.6 0.1 32.4 0.1 32.4C0.1 32.3 0.1 25.1 0.1 16.4C0.1 1.0 0.1 0.5 0.3 0.3C0.6 -0.0 32.4 -0.0 32.7 0.3C33.0 0.6 33.0 32.5 32.7 32.7C32.3 33.0 0.6 33.0 0.3 32.7ZM30.5 30.5C30.9 30.2 30.9 2.8 30.5 2.5C30.2 2.1 2.8 2.1 2.5 2.5C2.2 2.7 2.2 2.7 2.2 16.4C2.2 27.2 2.2 30.1 2.3 30.3C2.6 30.8 2.0 30.8 16.6 30.8C30.3 30.8 30.3 30.8 30.5 30.5ZM12.7 26.3C12.3 26.2 12.1 25.8 12.1 25.1C12.0 24.3 12.2 24.1 13.1 24.1C13.5 24.1 13.6 24.0 13.9 23.9C14.3 23.5 14.3 9.5 13.8 9.1C13.6 8.9 13.5 8.9 11.4 8.9C8.9 9.0 8.9 9.0 8.9 10.0C9.0 10.8 8.8 11.0 7.9 11.0C7.2 11.0 6.7 10.8 6.7 10.5C6.6 10.4 6.6 9.7 6.6 8.8C6.7 7.3 6.7 7.3 7.0 7.0L7.3 6.7L16.5 6.7L25.7 6.7L26.0 7.0C26.3 7.3 26.3 7.3 26.4 8.8C26.4 9.7 26.4 10.4 26.3 10.5C26.3 10.8 25.8 11.0 25.1 11.0C24.2 11.0 24.0 10.8 24.1 10.0C24.1 8.9 24.1 8.9 21.5 8.9C19.2 8.9 19.2 9.0 19.0 9.2C18.7 9.4 18.7 9.4 18.7 16.5C18.7 24.7 18.6 24.0 19.9 24.1C20.8 24.2 21.0 24.3 20.9 25.2C20.9 25.7 20.9 25.8 20.7 26.1C20.4 26.4 20.4 26.4 16.7 26.4C14.6 26.4 12.9 26.4 12.7 26.3Z" },
  image: { w: 35.1, h: 34.0, d: "M26.6 32.2C26.7 29.9 26.8 30.1 24.1 30.0C21.5 29.9 21.6 30.0 21.6 28.3C21.6 27.3 21.7 27.3 22.0 27.0C22.3 26.6 22.3 26.6 24.1 26.6C26.6 26.6 26.6 26.7 26.6 24.0C26.6 22.3 26.6 22.3 27.0 22.0C27.3 21.7 27.3 21.7 28.3 21.6C30.0 21.6 30.0 21.6 30.0 24.0C30.0 26.8 29.9 26.7 32.5 26.7C33.6 26.6 34.5 26.6 34.6 26.7C34.9 26.8 35.0 27.3 35.0 28.4C35.1 30.1 35.2 30.0 32.5 30.0C29.8 30.0 30.0 29.8 30.0 32.2L30.0 34.0L28.3 34.0L26.6 34.0L26.6 32.2ZM2.2 29.9C1.7 29.7 0.3 28.3 0.1 27.7C-0.0 27.2 -0.0 2.8 0.1 2.3C0.3 1.7 1.7 0.3 2.3 0.1C2.8 -0.0 27.2 -0.0 27.7 0.1C28.3 0.3 29.7 1.7 29.9 2.3C30.1 2.9 30.0 17.6 29.9 18.0C29.7 18.4 29.5 18.4 28.5 18.4C27.3 18.4 27.2 18.4 26.5 17.4C25.3 15.7 22.1 12.7 21.5 12.7C21.4 12.7 19.4 14.7 16.9 17.1C12.2 21.8 12.0 22.0 11.5 21.7C10.8 21.3 10.3 20.9 9.5 20.1C9.0 19.6 8.5 19.2 8.4 19.2C8.2 19.2 4.1 23.3 3.6 24.0C3.2 24.6 3.2 25.4 3.5 26.0C3.8 26.7 3.4 26.6 10.9 26.7C18.9 26.7 18.3 26.6 18.4 28.3C18.4 29.5 18.4 29.7 18.0 29.8C17.6 30.0 2.8 30.1 2.2 29.9ZM4.2 18.2C4.5 18.0 4.9 17.7 5.2 17.4C5.4 17.1 6.1 16.5 6.7 16.0C7.7 15.0 7.7 15.0 8.3 15.0C9.0 15.0 9.2 15.1 10.4 16.3C11.5 17.5 11.4 17.5 12.0 17.2C12.3 17.0 19.7 9.8 20.0 9.3C20.3 9.0 21.3 8.3 21.7 8.3C22.2 8.3 22.9 8.9 24.6 10.6C26.9 12.9 26.8 13.0 26.8 8.0C26.8 3.9 26.8 3.8 26.2 3.5C25.9 3.3 4.3 3.3 4.0 3.5C3.3 3.8 3.4 3.4 3.3 11.2C3.3 15.2 3.3 18.4 3.4 18.5C3.4 18.7 3.7 18.6 4.2 18.2ZM8.7 11.7C7.6 11.2 7.1 10.7 6.9 10.0C6.2 7.9 8.0 6.2 10.0 6.9C10.8 7.1 10.9 7.2 11.4 8.1C11.8 8.8 11.9 9.1 11.6 9.8C11.2 11.0 9.5 12.1 8.7 11.7Z" },
  pencil: { w: 25.3, h: 25.0, d: "M1.0 24.9C0.1 24.8 0.0 24.6 0.0 21.1C0.0 19.0 0.1 18.3 0.2 17.9C0.3 17.5 0.9 16.8 8.6 9.1C17.0 0.8 17.7 0.1 18.4 0.1C19.3 0.1 20.4 0.9 22.3 2.8C24.9 5.3 25.3 6.3 24.4 7.7C24.1 8.2 11.4 21.0 10.4 21.8C10.0 22.1 9.9 22.5 10.1 22.7C10.3 22.8 12.0 22.8 17.3 22.8C25.0 22.8 25.0 22.8 25.2 23.4C25.5 24.2 25.2 24.8 24.3 24.9C23.6 25.0 1.6 25.0 1.0 24.9ZM11.8 17.6C15.0 14.4 16.9 12.4 16.9 12.3C16.9 12.0 13.0 8.1 12.7 8.1C12.5 8.1 2.4 18.2 2.3 18.5C2.2 18.6 2.2 19.5 2.2 20.5C2.1 23.0 1.9 22.8 4.6 22.8L6.7 22.8L11.8 17.6ZM18.8 10.6C19.0 10.5 19.1 10.4 19.1 10.4C19.1 10.3 19.8 9.6 20.6 8.8C23.0 6.4 23.0 6.7 20.7 4.4C19.7 3.4 18.9 2.6 18.8 2.6C18.4 2.3 17.9 2.7 16.4 4.2C15.6 5.0 14.8 5.8 14.6 5.9C14.4 6.1 14.3 6.3 14.3 6.4C14.3 6.6 18.1 10.5 18.4 10.6C18.5 10.7 18.6 10.7 18.6 10.7C18.6 10.7 18.7 10.6 18.8 10.6Z" },
  brush: { w: 24.9, h: 25.1, d: "M19.2 23.5C17.4 21.6 17.4 21.7 17.4 21.3C17.4 20.3 18.0 20.0 19.4 20.2C20.0 20.3 21.2 20.3 22.3 20.3C24.2 20.2 24.2 20.2 24.5 20.6C25.1 21.3 25.0 21.7 23.6 23.0C23.1 23.4 22.4 24.1 22.0 24.5C21.1 25.4 21.1 25.4 19.2 23.5ZM0.4 22.2C-0.1 21.7 -0.1 21.3 0.3 19.3C0.6 17.7 0.7 17.6 1.1 17.0C1.2 16.9 1.4 16.5 1.5 16.2C1.9 15.0 4.2 12.1 6.5 9.9C7.1 9.3 7.4 9.2 8.3 9.5C8.7 9.6 8.8 9.6 9.1 9.5C9.3 9.4 11.3 7.5 14.1 4.7C18.0 0.8 18.8 0.0 19.1 0.0C19.5 0.0 22.5 3.1 22.5 3.4C22.5 3.7 21.6 4.6 17.7 8.5C12.4 13.8 12.7 13.4 13.1 14.4C13.4 15.3 13.4 15.3 11.6 17.0C10.7 17.9 9.7 18.8 9.4 19.0C9.1 19.2 8.6 19.6 8.4 19.7C8.2 19.9 7.7 20.2 7.5 20.4C7.2 20.6 6.7 20.9 6.3 21.1C6.0 21.3 5.6 21.5 5.4 21.6C5.1 21.8 4.8 21.9 4.5 21.9C4.3 22.0 3.7 22.1 3.4 22.2C3.0 22.3 2.2 22.4 1.7 22.5C0.7 22.5 0.7 22.5 0.4 22.2ZM3.3 20.5C5.1 19.8 5.5 19.7 6.2 19.3C7.3 18.6 7.6 18.4 7.6 18.3C7.6 18.3 7.8 18.1 8.1 17.8C9.1 17.1 9.1 16.9 7.3 15.1C5.7 13.5 5.3 13.3 4.8 14.3C4.6 14.5 4.4 14.7 4.3 14.8C4.2 14.9 4.0 15.0 3.9 15.2C3.8 15.4 3.5 15.9 3.3 16.3C3.1 16.7 2.7 17.4 2.5 17.9C2.4 18.4 2.1 19.0 2.0 19.4C1.6 20.1 1.6 20.2 1.9 20.6C2.3 20.9 2.3 20.9 3.3 20.5ZM10.9 15.3C11.4 14.8 11.5 14.5 11.3 13.9C10.9 12.9 10.8 13.1 15.9 8.0C19.0 4.9 20.3 3.5 20.3 3.4C20.3 3.1 19.4 2.2 19.1 2.2C18.9 2.2 17.6 3.4 14.5 6.6C9.8 11.3 9.6 11.5 8.9 11.3C7.6 10.9 6.2 12.0 7.1 12.7C7.4 13.0 9.5 15.1 9.8 15.4C10.1 15.8 10.4 15.8 10.9 15.3Z" },
  cursor: { w: 22.0, h: 22.0, d: "M8.1 21.8C7.7 21.5 7.1 20.4 7.0 19.8C7.0 19.5 6.8 18.9 6.6 18.6C6.4 18.3 6.2 17.6 6.0 17.1C5.8 16.5 5.5 15.8 5.4 15.4C5.2 15.1 5.0 14.5 4.9 14.1C4.8 13.6 4.7 13.3 4.5 13.0C4.1 12.5 4.1 12.5 4.0 11.8C3.9 11.4 3.8 10.8 3.6 10.5C3.4 10.2 3.2 9.5 3.0 8.9C2.8 8.4 2.5 7.7 2.4 7.4C2.2 7.2 2.1 6.6 2.0 6.3C1.9 5.8 1.8 5.4 1.5 5.0C1.2 4.6 1.1 4.3 1.0 3.9C1.0 3.6 0.8 3.0 0.7 2.6C0.2 1.8 -0.0 1.1 -0.0 0.7C0.0 0.4 0.4 0.0 0.9 -0.0C1.2 -0.0 1.5 0.1 2.5 0.7C2.7 0.7 3.0 0.9 3.4 0.9C3.7 1.0 4.2 1.1 4.5 1.3C5.4 1.8 6.0 2.0 6.7 2.1C7.1 2.2 7.5 2.3 7.8 2.5C8.1 2.7 8.6 2.9 9.1 3.0C9.5 3.1 10.0 3.3 10.1 3.4C10.4 3.7 10.6 3.7 11.7 4.0C12.0 4.1 12.6 4.3 13.1 4.5C13.7 4.8 14.3 5.0 14.7 5.1C15.1 5.2 15.5 5.3 15.8 5.5C16.1 5.7 16.6 5.9 17.1 6.0C17.5 6.1 18.0 6.3 18.1 6.4C18.5 6.7 18.6 6.8 19.5 6.9C20.8 7.2 21.9 7.9 21.9 8.4C21.9 8.7 21.5 9.1 21.3 9.1C21.2 9.1 20.8 9.3 20.3 9.5C19.8 9.7 19.1 9.9 18.7 10.0C18.2 10.1 17.7 10.2 17.3 10.5C16.8 10.7 16.4 10.9 16.0 10.9C14.5 11.1 14.4 11.6 15.8 12.7C16.2 13.0 17.5 14.3 18.8 15.6C20.1 16.9 21.3 18.1 21.6 18.3C21.9 18.6 21.9 18.6 21.9 19.1C21.9 19.6 21.9 19.6 20.9 20.6C19.7 21.7 19.4 21.9 19.1 21.7C18.7 21.6 16.2 19.2 13.9 16.9C11.4 14.4 11.2 14.3 10.9 15.9C10.8 16.2 10.7 16.7 10.5 17.0C10.4 17.3 10.2 17.9 10.1 18.4C10.0 18.9 9.8 19.5 9.7 19.7C9.7 19.9 9.4 20.5 9.3 20.9C8.9 22.0 8.6 22.2 8.1 21.8Z" },
  hand: { w: 26.3, h: 28.0, d: "M11.1 27.9C10.9 27.9 10.6 27.7 10.5 27.5C10.3 27.4 9.9 27.1 9.7 27.0C8.9 26.7 0.0 17.8 0.0 17.4C0.0 16.7 0.9 15.9 1.9 15.6C2.3 15.5 3.8 16.0 4.3 16.5C4.5 16.7 4.9 16.9 5.2 17.0C5.6 17.1 6.0 17.3 6.1 17.5C6.7 18.0 7.5 18.2 7.9 17.8C8.1 17.6 8.1 17.5 8.1 11.1C8.1 4.7 8.1 4.6 8.3 4.1C8.6 3.2 8.9 3.0 9.9 3.0C11.5 3.0 11.4 2.8 11.5 8.2C11.6 12.4 11.6 12.4 11.8 12.6C12.1 12.9 12.3 12.9 12.6 12.6C12.9 12.4 12.9 12.4 12.9 6.9C12.9 0.8 12.8 1.3 13.5 0.5C14.3 -0.3 15.6 -0.1 16.2 0.9C16.4 1.2 16.4 1.2 16.4 6.7C16.4 12.9 16.4 12.7 17.0 12.8C17.7 12.8 17.7 13.0 17.7 7.6C17.7 3.0 17.7 2.7 17.9 2.3C18.6 0.8 19.6 0.7 20.9 1.9L21.4 2.4L21.3 7.3C21.3 12.8 21.3 12.9 21.9 12.9C22.2 12.9 22.5 12.7 22.5 12.4C22.5 12.3 22.5 11.1 22.5 9.8C22.5 6.2 22.6 5.5 23.5 5.0C24.4 4.5 25.4 4.8 26.0 5.7C26.2 6.2 26.2 6.2 26.2 15.3L26.2 24.4L25.9 24.9C25.7 25.2 25.4 25.7 25.3 25.9C25.1 26.4 24.6 26.8 23.9 27.2C23.7 27.3 23.4 27.5 23.3 27.6C23.1 27.7 22.8 27.9 22.6 27.9C22.0 28.0 11.6 28.0 11.1 27.9Z" },
  parspace: { w: 24.3, h: 22.8, d: "M9.7 22.5C9.3 22.1 9.6 21.1 10.2 20.7C10.4 20.6 11.5 20.6 14.5 20.6C18.5 20.6 18.5 20.6 18.9 20.9C19.7 21.4 19.9 21.8 19.5 22.3C19.2 22.8 18.7 22.8 14.2 22.8C10.0 22.8 10.0 22.8 9.7 22.5ZM9.9 17.7C9.3 17.3 9.4 16.1 10.2 15.7C10.4 15.6 12.0 15.6 16.9 15.6L23.4 15.6L23.8 16.0C24.5 16.7 24.5 17.3 23.8 17.6C23.3 17.8 10.3 17.9 9.9 17.7ZM1.8 16.5C0.4 15.2 0.1 14.7 0.1 14.2C0.1 13.6 0.8 13.2 1.5 13.5C2.5 13.8 2.5 13.7 2.6 11.6C2.6 9.4 2.5 9.2 1.6 9.5C0.4 9.9 -0.3 9.1 0.3 8.0C0.5 7.8 1.1 7.1 1.7 6.5C3.5 4.8 3.6 4.8 5.5 6.7C7.0 8.2 7.3 8.7 7.0 9.2C6.7 9.6 6.4 9.7 5.8 9.5C4.7 9.1 4.7 9.1 4.7 11.5C4.7 13.9 4.7 13.9 5.7 13.5C6.6 13.2 7.0 13.4 7.0 14.3C7.0 14.8 6.9 14.9 5.5 16.3C4.2 17.7 4.1 17.7 3.4 17.7C3.0 17.7 3.0 17.7 1.8 16.5ZM10.1 7.2C9.2 6.8 9.2 5.6 10.1 5.2C11.1 4.9 18.0 4.9 19.1 5.4C20.0 5.7 19.8 6.9 18.8 7.2C18.2 7.4 10.5 7.3 10.1 7.2ZM10.1 2.2C9.2 1.7 9.2 0.6 10.2 0.2C10.9 -0.0 23.0 -0.1 23.5 0.2C24.4 0.7 24.4 1.3 23.7 1.9L23.3 2.3L16.9 2.3C11.8 2.3 10.4 2.3 10.1 2.2Z" },
  grid: { w: 22.0, h: 22.0, d: "M1.4 21.9C1.1 21.7 0.2 20.8 0.1 20.5C-0.1 20.0 -0.0 13.5 0.1 13.1C0.4 12.6 1.0 11.9 1.4 11.8C1.6 11.7 2.9 11.7 5.2 11.6C9.9 11.6 10.1 11.7 10.3 13.6C10.4 14.1 10.4 15.8 10.4 17.5C10.3 22.1 10.4 22.0 5.0 22.0C2.5 22.0 1.7 22.0 1.4 21.9ZM13.0 21.9C12.9 21.8 12.6 21.6 12.4 21.4C11.7 20.8 11.7 20.8 11.6 16.9C11.6 12.1 11.7 11.9 13.6 11.7C14.9 11.5 20.1 11.6 20.6 11.8C21.3 12.0 21.8 12.5 21.9 13.2C22.0 13.9 22.0 20.1 21.9 20.5C21.8 20.8 20.9 21.7 20.5 21.9C20.1 22.1 13.5 22.1 13.0 21.9ZM8.4 19.8C8.6 19.6 8.6 19.6 8.6 16.7C8.6 14.1 8.6 13.7 8.4 13.6C8.3 13.4 7.9 13.4 5.3 13.4C2.4 13.4 2.4 13.4 2.2 13.6C2.0 13.8 2.0 14.0 2.0 16.4C2.0 19.7 1.9 19.5 2.2 19.8C2.4 20.0 2.4 20.0 5.3 20.0C8.0 20.0 8.2 20.0 8.4 19.8ZM19.8 19.8C20.0 19.5 20.0 19.5 20.0 16.7C20.0 13.7 20.0 13.7 19.7 13.5C19.3 13.3 13.8 13.4 13.6 13.6C13.4 13.7 13.4 14.1 13.4 16.7C13.4 19.6 13.4 19.6 13.6 19.8C13.8 20.0 14.0 20.0 16.7 20.0C19.6 20.0 19.6 20.0 19.8 19.8ZM1.7 10.3C0.1 9.9 -0.0 9.6 0.0 5.1C0.0 1.4 -0.0 1.5 0.7 0.8C1.4 -0.0 1.3 0.0 5.2 0.0C8.9 -0.0 9.0 0.0 9.6 0.6C10.3 1.2 10.3 1.2 10.4 5.1C10.4 9.9 10.3 10.1 8.6 10.3C7.3 10.4 2.4 10.4 1.7 10.3ZM12.8 10.2C12.4 10.0 12.1 9.9 12.0 9.7C11.7 9.3 11.6 7.7 11.6 4.5C11.7 -0.1 11.6 0.0 17.0 0.0C20.6 -0.0 20.6 -0.0 21.3 0.8C22.0 1.5 22.0 1.4 22.0 5.2C22.0 9.1 22.0 9.1 21.2 9.8C20.7 10.3 20.1 10.4 16.5 10.4C13.6 10.4 13.4 10.4 12.8 10.2ZM8.4 8.4C8.6 8.3 8.6 7.9 8.6 5.3C8.6 2.4 8.6 2.4 8.4 2.2C8.2 2.0 8.0 2.0 5.3 2.0C1.6 2.0 2.0 1.6 2.0 5.3C2.0 8.2 2.0 8.4 2.4 8.6C2.8 8.7 8.2 8.6 8.4 8.4ZM19.8 8.4C20.0 8.2 20.0 7.9 20.0 5.6C20.0 2.3 20.1 2.5 19.8 2.2C19.6 2.0 19.6 2.0 16.7 2.0C14.0 2.0 13.8 2.0 13.6 2.2C13.4 2.4 13.4 2.4 13.4 5.3C13.4 7.8 13.4 8.3 13.6 8.4C13.7 8.6 14.0 8.6 16.2 8.6C19.5 8.7 19.6 8.7 19.8 8.4Z" },
  shapes: { w: 31.7, h: 30.0, d: "M9.6 29.9C9.0 29.7 9.1 29.4 9.8 28.3C10.2 27.8 10.6 27.1 10.7 26.8C10.9 26.4 11.1 25.9 11.3 25.6C11.5 25.3 11.7 25.0 11.8 24.8C11.8 24.6 12.0 24.3 12.2 24.2C12.4 24.0 12.6 23.6 12.7 23.2C12.9 22.9 13.1 22.5 13.2 22.3C13.4 22.1 13.6 21.7 13.7 21.4C13.8 21.1 14.0 20.7 14.1 20.6C14.3 20.4 14.5 20.0 14.6 19.7C14.8 19.4 15.1 19.0 15.2 18.8C15.4 18.6 15.6 18.1 15.7 17.8C15.9 17.4 16.1 16.9 16.3 16.6C16.5 16.3 16.7 16.0 16.8 15.8C16.8 15.6 17.0 15.3 17.2 15.2C17.4 15.0 17.6 14.6 17.7 14.2C17.9 13.9 18.1 13.5 18.2 13.3C18.4 13.1 18.6 12.7 18.7 12.4C19.1 11.5 19.8 10.5 20.2 10.5C20.4 10.5 20.5 10.6 20.8 11.3C20.9 11.5 21.1 11.9 21.2 12.1C21.4 12.3 21.6 12.7 21.6 13.0C21.7 13.3 22.0 13.7 22.1 13.9C22.3 14.1 22.6 14.5 22.7 14.7C22.8 15.0 23.0 15.4 23.2 15.6C23.3 15.8 23.6 16.2 23.6 16.5C23.7 16.8 24.0 17.2 24.2 17.5C24.3 17.8 24.6 18.2 24.6 18.4C24.7 18.6 24.9 18.9 25.1 19.1C25.3 19.3 25.5 19.8 25.7 20.2C25.9 20.5 26.1 21.0 26.2 21.1C26.4 21.3 26.6 21.7 26.6 22.0C26.7 22.3 27.0 22.7 27.1 22.9C27.3 23.1 27.6 23.5 27.7 23.7C27.8 24.0 28.0 24.4 28.2 24.6C28.3 24.8 28.6 25.2 28.6 25.5C28.7 25.8 29.0 26.2 29.1 26.5C29.3 26.7 29.6 27.2 29.7 27.4C29.8 27.7 30.0 28.1 30.2 28.2C30.9 29.0 31.0 29.5 30.6 29.8C30.3 30.0 10.2 30.1 9.6 29.9ZM20.3 26.7C25.0 26.7 25.2 26.7 25.2 26.3C25.2 26.0 24.7 24.9 24.3 24.4C24.1 24.1 23.8 23.6 23.7 23.4C23.6 23.2 23.4 22.7 23.2 22.5C23.1 22.3 22.9 21.8 22.8 21.6C22.7 21.3 22.5 20.9 22.3 20.7C22.1 20.5 21.9 20.1 21.7 19.7C21.6 19.4 21.4 19.0 21.3 18.9C21.0 18.6 20.8 18.3 20.8 17.9C20.6 17.2 20.1 16.9 19.8 17.3C19.5 17.6 18.8 18.9 18.6 19.3C18.6 19.5 18.4 19.9 18.2 20.0C18.0 20.2 17.8 20.6 17.6 20.9C17.5 21.2 17.3 21.6 17.1 21.8C17.0 21.9 16.8 22.3 16.7 22.7C16.5 23.1 16.3 23.6 16.1 23.8C15.9 24.0 15.7 24.4 15.6 24.7C15.5 24.9 15.3 25.3 15.1 25.5C14.7 26.2 15.0 27.1 15.6 26.8C15.7 26.8 17.8 26.7 20.3 26.7ZM5.7 26.3C5.6 26.2 5.2 26.0 4.9 26.0C4.6 25.9 4.2 25.6 4.0 25.4C3.8 25.2 3.5 25.0 3.4 25.0C3.0 24.8 1.9 23.7 1.7 23.3C1.6 23.1 1.4 22.7 1.2 22.4C0.9 22.0 0.8 21.7 0.7 21.0C0.6 20.6 0.4 19.9 0.3 19.6C0.0 18.7 0.0 16.6 0.3 15.6C0.4 15.3 0.6 14.6 0.6 14.2C0.8 13.4 1.6 12.1 2.3 11.2C2.4 11.1 2.7 10.8 2.8 10.6C2.9 10.4 3.2 10.1 3.4 10.0C3.7 9.9 4.0 9.6 4.2 9.5C4.4 9.3 4.7 9.1 5.0 9.0C5.2 8.9 5.6 8.6 5.8 8.5C6.7 7.8 10.0 7.4 12.1 7.8C12.8 8.0 13.6 8.1 13.7 8.2C13.9 8.2 14.1 8.3 14.3 8.5C14.4 8.6 14.8 8.8 15.1 9.0C16.0 9.4 16.0 10.0 15.2 11.2C14.5 12.3 14.1 12.3 13.2 11.6C12.5 11.0 12.1 11.0 10.1 11.0C8.1 10.9 7.8 11.0 7.2 11.4C7.0 11.6 6.7 11.8 6.5 11.9C6.0 12.1 5.0 13.1 4.5 13.7C4.4 14.0 4.1 14.3 4.0 14.5C3.8 14.7 3.7 15.1 3.7 15.4C3.6 15.6 3.5 16.2 3.4 16.6C3.3 17.3 3.3 17.5 3.4 17.9C3.5 18.1 3.6 18.8 3.6 19.3C3.7 19.9 3.8 20.3 4.0 20.5C4.1 20.6 4.3 20.9 4.5 21.2C4.9 21.7 5.9 22.8 6.3 23.1C7.9 24.1 8.0 24.7 6.9 26.0C6.4 26.6 6.1 26.6 5.7 26.3ZM29.1 18.2C28.4 17.9 28.5 18.4 28.4 10.9C28.4 3.5 28.4 3.8 27.9 3.4C27.6 3.3 14.2 3.2 13.8 3.4C13.7 3.5 13.6 3.7 13.5 3.9C13.3 4.6 13.3 4.6 13.0 4.8C12.6 5.1 10.7 5.0 10.3 4.7C9.9 4.4 9.9 0.6 10.3 0.3C10.8 -0.1 31.1 -0.1 31.5 0.2C31.7 0.4 31.7 0.4 31.7 9.0C31.7 17.7 31.7 18.0 31.3 18.2C31.1 18.3 29.3 18.3 29.1 18.2Z" },
  pennib: { w: 21.1, h: 21.0, d: "M2.0 20.9C1.6 20.8 1.6 20.5 2.0 20.1C2.1 20.0 4.0 18.1 6.2 16.0C8.8 13.4 10.2 12.1 10.4 12.0C11.3 11.8 11.6 11.3 11.2 10.3C10.9 9.4 9.4 9.7 9.0 10.6C8.9 11.1 8.6 11.5 5.2 14.9C3.1 17.0 1.3 18.9 1.0 19.1C0.6 19.6 0.2 19.8 0.0 19.4C-0.1 19.2 0.2 18.1 0.7 17.1C0.9 16.5 1.1 15.8 1.2 15.5C1.2 15.1 1.5 14.5 1.7 14.0C1.9 13.5 2.1 12.8 2.2 12.5C2.2 12.1 2.5 11.5 2.7 11.0C2.9 10.5 3.1 9.8 3.2 9.5C3.2 9.1 3.5 8.5 3.7 8.0C3.9 7.5 4.1 6.8 4.2 6.5C4.4 5.4 4.7 5.2 5.8 4.9C6.2 4.8 6.8 4.6 7.1 4.4C7.4 4.2 8.0 4.1 8.5 4.0C9.0 3.9 9.6 3.7 10.0 3.5C10.4 3.3 10.9 3.1 11.3 3.0C11.6 2.9 12.1 2.8 12.3 2.8C13.2 2.5 13.3 2.6 15.8 5.1C18.1 7.4 18.4 7.7 18.4 8.1C18.4 8.6 17.9 10.2 17.6 10.9C17.4 11.3 17.2 11.9 17.2 12.3C17.1 12.7 16.8 13.4 16.7 13.8C16.5 14.2 16.3 14.8 16.2 15.1C15.9 16.3 15.4 16.7 14.2 16.9C13.7 17.0 13.2 17.2 13.0 17.3C12.5 17.7 12.2 17.8 11.2 17.9C10.8 18.0 10.3 18.2 10.0 18.3C9.5 18.7 9.1 18.8 8.2 18.9C7.7 19.0 7.3 19.2 7.0 19.3C6.6 19.6 5.8 19.9 5.4 19.9C5.0 19.9 4.4 20.1 3.8 20.5C3.2 20.8 2.5 21.0 2.0 20.9ZM19.3 6.1C18.8 6.0 15.3 2.5 15.0 2.0C14.8 1.4 14.8 1.3 15.6 0.6C16.5 -0.3 16.6 -0.2 17.6 0.8C18.0 1.3 19.0 2.2 19.7 3.0C21.4 4.5 21.4 4.6 20.5 5.5C19.8 6.3 19.7 6.3 19.3 6.1Z" },
  stamp: { w: 27.5, h: 29.2, d: "M0.5 29.1C0.2 28.9 0.0 28.6 0.1 28.3C0.2 27.8 0.3 27.8 7.8 27.8C14.7 27.9 14.7 27.9 14.9 28.1C15.2 28.4 15.1 28.7 14.9 29.0C14.6 29.2 14.6 29.2 7.7 29.2C2.3 29.2 0.7 29.2 0.5 29.1ZM22.8 28.7C22.6 28.5 22.4 28.1 22.2 27.7C21.8 26.4 21.4 26.1 20.1 25.8C19.5 25.6 19.1 25.2 19.1 24.7C19.1 24.2 19.3 24.0 20.1 23.9C21.1 23.8 21.7 23.3 22.4 21.9C23.1 20.4 23.7 20.3 24.2 21.7C24.6 23.0 25.4 23.8 26.4 23.9C28.1 24.1 27.8 25.6 26.0 25.9C25.7 25.9 25.3 26.0 25.2 26.1C25.1 26.2 24.1 28.2 24.1 28.4C24.1 29.0 23.2 29.2 22.8 28.7ZM2.5 24.7C1.5 24.1 1.0 23.7 0.5 22.9C-0.0 22.1 -0.0 22.1 0.0 20.8C0.1 19.6 0.1 19.4 0.3 18.9C0.8 17.9 1.9 17.0 2.6 16.9C2.8 16.8 3.3 16.6 3.7 16.4C4.1 16.3 4.8 16.0 5.1 15.9C5.5 15.9 6.1 15.6 6.6 15.4C7.9 14.9 8.1 14.7 8.2 13.7C8.2 13.3 8.3 12.5 8.4 11.9C8.6 10.1 8.6 9.1 8.3 8.3C7.4 6.6 7.2 5.2 7.4 4.2C8.0 1.9 8.9 1.0 11.2 0.3C12.4 -0.1 13.0 -0.1 14.1 0.4C14.5 0.7 15.1 0.9 15.2 0.9C16.1 1.2 17.5 3.8 17.5 5.2C17.5 5.8 17.0 7.2 16.5 8.6C16.1 9.3 16.1 9.9 16.4 11.7C16.5 12.4 16.6 13.3 16.6 13.5C16.6 14.7 17.5 15.5 19.4 15.8C21.2 16.2 22.3 17.1 21.6 17.7C21.3 18.0 20.1 17.9 19.2 17.3C19.0 17.2 18.5 17.0 18.1 16.9C16.9 16.6 15.8 15.9 15.4 15.2C15.2 14.7 15.0 13.5 14.9 11.4C14.7 9.0 14.8 8.3 15.5 7.1C16.0 6.0 16.1 4.7 15.8 3.8C15.5 3.0 14.4 2.1 13.5 1.8C10.1 0.7 7.5 4.3 9.4 7.5C10.1 8.5 10.1 9.6 9.8 13.3C9.6 15.4 8.7 16.4 6.3 17.0C6.0 17.1 5.4 17.4 5.0 17.6C4.7 17.7 4.3 17.9 4.2 17.9C3.8 17.9 3.1 18.2 2.6 18.6C1.0 19.7 1.1 22.3 2.7 23.1C3.2 23.4 3.2 23.4 8.9 23.4C14.6 23.4 14.6 23.4 14.9 23.7C15.2 24.1 15.2 24.4 14.8 24.7C14.4 25.0 3.2 25.0 2.5 24.7Z" },
  note: { w: 29.0, h: 28.0, d: "M19.8 27.9C19.5 27.8 19.1 27.6 18.9 27.5C18.6 27.3 18.2 27.1 17.9 27.0C17.3 26.8 16.3 25.8 15.9 25.1C15.7 24.9 15.5 24.5 15.4 24.3C15.1 24.0 14.6 22.3 14.6 21.4C14.5 20.7 14.9 18.9 15.3 18.0C15.5 17.3 17.5 15.3 18.1 15.1C18.3 15.0 18.8 14.7 19.3 14.5C20.7 13.9 23.3 13.9 24.2 14.6C24.4 14.7 24.8 14.9 25.1 15.0C25.5 15.1 25.8 15.3 26.0 15.5C26.3 15.8 26.6 16.0 26.7 16.2C27.9 17.3 28.7 18.7 28.9 20.1C29.1 21.2 28.8 23.2 28.5 23.7C28.3 23.9 28.1 24.3 28.0 24.6C27.7 25.3 26.1 26.8 25.5 27.0C25.3 27.1 24.8 27.3 24.6 27.5C24.3 27.7 23.9 27.8 23.6 27.9C22.9 28.0 20.3 28.0 19.8 27.9ZM0.5 25.1C-0.0 25.0 0.0 25.5 0.0 12.6C0.0 0.4 0.0 0.3 0.4 0.2C0.7 0.0 25.5 0.1 25.7 0.2C26.0 0.4 26.0 0.4 26.0 6.2C26.0 11.4 26.0 11.7 25.8 11.9C25.5 12.1 25.0 12.0 24.3 11.6C23.2 10.9 23.3 11.3 23.2 7.1C23.2 3.4 23.2 3.4 23.0 3.1C22.5 2.8 3.5 2.8 3.1 3.1C2.8 3.4 2.8 21.6 3.1 22.1C3.3 22.6 3.4 22.6 7.2 22.6C11.5 22.6 11.4 22.6 11.8 23.4C12.2 24.0 12.2 24.7 11.9 24.9C11.8 25.1 1.4 25.2 0.5 25.1ZM22.3 25.0C22.5 24.7 22.5 24.7 22.5 23.6C22.5 22.0 22.7 21.8 24.3 21.9C25.7 22.0 26.0 21.8 26.0 21.1C26.0 20.4 25.8 20.2 24.4 20.2C22.7 20.2 22.4 20.0 22.6 18.5C22.6 17.3 22.4 16.9 21.7 16.9C21.0 16.9 20.9 17.2 20.9 18.6C21.0 20.2 20.9 20.2 19.3 20.2C18.1 20.2 17.8 20.3 17.4 20.8C17.0 21.6 17.6 21.9 19.3 21.9C21.0 21.9 20.9 21.9 20.9 23.5C20.9 24.6 21.0 24.8 21.1 25.0C21.4 25.3 21.9 25.3 22.3 25.0ZM6.2 19.6C5.8 19.3 5.7 17.5 6.1 17.2C6.4 16.9 11.7 16.9 12.0 17.2C12.4 17.5 11.9 19.3 11.3 19.6C10.8 19.9 6.5 19.9 6.2 19.6ZM6.1 13.8C5.7 13.5 5.8 11.6 6.2 11.4C6.5 11.2 18.0 11.1 18.4 11.3C18.7 11.5 18.6 11.6 17.9 11.9C17.6 12.1 17.1 12.3 17.0 12.5C16.8 12.6 16.5 12.8 16.2 12.9C16.0 13.0 15.6 13.2 15.4 13.4C14.8 14.0 14.9 14.0 10.5 14.0C6.5 14.0 6.3 14.0 6.1 13.8ZM6.4 8.4C5.8 8.2 5.6 6.6 6.1 6.2C6.5 5.8 19.5 5.7 19.9 6.1C20.3 6.6 20.3 7.7 19.8 8.2C19.6 8.4 19.6 8.4 13.1 8.4C9.5 8.4 6.5 8.4 6.4 8.4Z" },
  redact: { w: 24.9, h: 17.5, d: "M7.2 17.4C0.5 17.3 0.8 17.4 0.3 16.7C0.1 16.4 0.1 16.4 0.2 16.0C0.6 15.0 0.1 15.1 7.2 15.0C14.2 15.0 14.2 15.0 14.6 15.6C15.1 16.3 14.6 17.3 13.7 17.4C13.5 17.4 10.6 17.4 7.2 17.4ZM8.2 12.4C2.9 12.3 2.6 12.3 1.7 11.8C1.2 11.6 0.7 10.9 0.4 10.2C-0.1 8.9 -0.1 9.0 0.3 7.7C0.7 6.5 0.7 6.3 1.4 6.0C1.7 5.8 2.1 5.5 2.3 5.3C2.7 5.0 2.7 5.0 8.4 5.0C14.6 5.0 14.8 5.0 15.5 5.5C15.7 5.7 16.0 5.9 16.1 6.0C16.2 6.0 16.5 6.4 16.8 6.8C17.4 7.5 17.4 7.5 17.3 8.8C17.3 9.7 17.3 10.0 17.2 10.2C16.9 10.7 16.2 11.6 16.0 11.8C15.8 11.9 13.8 12.5 13.5 12.5C13.4 12.5 11.0 12.4 8.2 12.4ZM14.2 9.8C14.4 9.7 14.8 9.0 14.8 8.6C14.8 8.3 14.4 7.9 13.8 7.8C13.0 7.5 4.3 7.5 3.5 7.8C2.1 8.2 2.4 9.7 3.9 9.9C4.6 10.0 14.0 9.9 14.2 9.8ZM19.7 9.9C18.9 9.7 18.5 8.6 19.0 8.1C19.6 7.6 20.1 7.5 22.1 7.6C24.0 7.7 24.3 7.7 24.7 8.3C24.9 8.6 24.9 8.6 24.8 9.0C24.4 9.9 24.4 9.9 22.1 10.0C21.0 10.0 19.9 9.9 19.7 9.9ZM12.2 2.4C-0.1 2.3 0.8 2.4 0.3 1.7C0.0 1.4 0.2 0.7 0.7 0.3C0.9 0.1 0.9 0.1 12.4 0.1C25.0 0.1 24.2 0.0 24.6 0.6C25.1 1.4 24.5 2.3 23.6 2.4C23.5 2.4 18.4 2.4 12.2 2.4Z" },
  checker: { w: 20.0, h: 20.0, d: "M0.2 19.8C0.0 19.6 0.0 19.5 0.0 18.0C-0.0 15.9 -0.1 16.0 2.0 16.0C4.2 16.0 4.0 15.8 4.0 18.0C4.0 20.1 4.1 20.0 2.0 20.0C0.5 20.0 0.4 20.0 0.2 19.8ZM8.2 19.8C7.9 19.5 7.9 16.4 8.2 16.2C8.4 15.9 11.6 15.9 11.8 16.2C12.0 16.3 12.0 16.6 12.0 18.0C12.0 20.1 12.1 20.0 10.0 20.0C8.5 20.0 8.4 20.0 8.2 19.8ZM16.2 19.8C15.9 19.5 15.9 16.4 16.2 16.2C16.4 15.9 19.5 15.9 19.8 16.2C20.1 16.6 20.1 19.5 19.8 19.8C19.5 20.1 16.5 20.1 16.2 19.8ZM4.2 15.8C3.9 15.6 3.9 12.4 4.2 12.2C4.4 11.9 7.6 11.9 7.8 12.2C8.1 12.4 8.1 15.6 7.8 15.8C7.7 16.0 7.4 16.0 6.0 16.0C4.6 16.0 4.3 16.0 4.2 15.8ZM12.2 15.8C11.9 15.6 11.9 12.4 12.2 12.2C12.4 11.9 15.6 11.9 15.8 12.2C16.1 12.4 16.1 15.6 15.8 15.8C15.7 16.0 15.4 16.0 14.0 16.0C12.6 16.0 12.3 16.0 12.2 15.8ZM0.2 11.8C0.0 11.6 0.0 11.5 0.0 10.0C-0.0 7.9 -0.1 8.0 2.0 8.0C3.4 8.0 3.7 8.0 3.8 8.2C4.1 8.4 4.1 11.6 3.8 11.8C3.6 12.1 0.5 12.1 0.2 11.8ZM8.2 11.8C7.9 11.6 7.9 8.4 8.2 8.2C8.4 7.9 11.6 7.9 11.8 8.2C12.1 8.4 12.1 11.6 11.8 11.8C11.6 12.1 8.4 12.1 8.2 11.8ZM16.2 11.8C16.0 11.7 16.0 11.4 16.0 10.0C16.0 7.8 15.8 8.0 17.9 8.0C20.1 8.0 20.0 7.9 20.0 10.0C20.0 12.1 20.1 12.0 17.9 12.0C16.6 12.0 16.3 12.0 16.2 11.8ZM4.2 7.8C3.9 7.6 3.9 4.4 4.2 4.2C4.4 3.9 7.6 3.9 7.8 4.2C8.1 4.4 8.1 7.6 7.8 7.8C7.6 8.1 4.4 8.1 4.2 7.8ZM12.2 7.8C11.9 7.6 11.9 4.4 12.2 4.2C12.4 3.9 15.6 3.9 15.8 4.2C16.1 4.4 16.1 7.6 15.8 7.8C15.6 8.1 12.4 8.1 12.2 7.8ZM0.2 3.8C0.0 3.6 0.0 3.5 0.0 2.0C-0.0 -0.1 -0.1 -0.0 2.0 -0.0C4.1 -0.0 4.0 -0.1 4.0 2.0C4.0 4.2 4.2 4.0 2.0 4.0C0.5 4.0 0.4 4.0 0.2 3.8ZM8.2 3.8C7.9 3.6 7.9 0.5 8.2 0.2C8.5 -0.1 11.5 -0.1 11.8 0.2C12.1 0.5 12.1 3.6 11.8 3.8C11.6 4.1 8.4 4.1 8.2 3.8ZM16.2 3.8C15.9 3.6 15.9 0.5 16.2 0.2C16.5 -0.1 19.5 -0.1 19.8 0.2C20.1 0.5 20.1 3.4 19.8 3.8C19.5 4.1 16.4 4.1 16.2 3.8Z" },
};
// the big icons are drawn a little smaller so they look as big as the other toolbar icons
const TRACE_SCALE = { cursor: 1, hand: 0.88, pencil: 0.95, shapes: 0.8, brush: 0.95, edittext: 0.8, image: 0.8 };
function Ic({ n, size = 28, fill = false }) {
  const em = `${size / 16}em`;
  const tr = TRACED[n];
  if (tr) {
    const k = (size / 28 / 16) * (TRACE_SCALE[n] ?? 1);
    return (
      <svg width={`${tr.w * k}em`} height={`${tr.h * k}em`} viewBox={`0 0 ${tr.w} ${tr.h}`} fill="currentColor" aria-hidden="true">
        <path fillRule="evenodd" d={tr.d} />
      </svg>
    );
  }
  return (
    <svg width={em} height={em} viewBox="0 0 24 24" fill={fill ? "currentColor" : "none"} stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[n]} /></svg>
  );
}

const FAMS = {
  sans: ["helv", "hebo", "heit", "hebi"],
  serif: ["tiro", "tibo", "tiit", "tibi"],
  mono: ["cour", "cobo", "coit", "cobi"],
};
const fontCode = (fam, bold, italic) => FAMS[fam][(bold ? 1 : 0) + (italic ? 2 : 0)];
const parseFont = (code) => {
  for (const [fam, list] of Object.entries(FAMS)) {
    const i = list.indexOf(code);
    if (i >= 0) return { fam, bold: !!(i & 1), italic: !!(i & 2) };
  }
  return { fam: "sans", bold: false, italic: false };
};
const cssFont = (code) => {
  const { fam, bold, italic } = parseFont(code);
  return {
    fontFamily: fam === "serif" ? "'Times New Roman', serif" : fam === "mono" ? "'Courier New', monospace" : "Arial, Helvetica, sans-serif",
    fontWeight: bold ? 700 : 400,
    fontStyle: italic ? "italic" : "normal",
  };
};
const decoration = (i) => [i.ul && "underline", i.st && "line-through"].filter(Boolean).join(" ") || "none";
const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

// arrow, checkmark and cross are saved as normal freehand lines, so the backend needs no special code
const arrowPts = (x1, y1, x2, y2, pg) => {
  const dx = (x2 - x1) * pg.w, dy = (y2 - y1) * pg.h;
  const len = Math.hypot(dx, dy) || 1;
  const head = clamp(len * 0.25, 10, 26);
  const a = Math.atan2(dy, dx);
  const wing = (s) => [x2 - (Math.cos(a + s) * head) / pg.w, y2 - (Math.sin(a + s) * head) / pg.h];
  return [[x1, y1], [x2, y2], wing(0.5), [x2, y2], wing(-0.5)];
};
const glyphPts = (kind, b) => {
  const P = (u, v) => [b.x + u * b.w, b.y + v * b.h];
  return kind === "check"
    ? [P(0.1, 0.55), P(0.38, 0.85), P(0.92, 0.15)]
    : [P(0.1, 0.1), P(0.9, 0.9), P(0.5, 0.5), P(0.9, 0.1), P(0.1, 0.9)];
};
const toPolyline = (i, pg) => {
  if (i.type === "arrow") return { ...i, type: "draw", pts: arrowPts(i.x1, i.y1, i.x2, i.y2, pg) };
  if (i.type === "check" || i.type === "cross") return { ...i, type: "draw", pts: glyphPts(i.type, i) };
  return i;
};

// page helpers: p.w and p.h are the page size as loaded, p.rot is the extra rotation chosen here
const odd = (p) => p.rot % 180 !== 0;
const view = (p) => (odd(p) ? { w: p.h, h: p.w } : { w: p.w, h: p.h });
const imgStyle = (p) => {
  const base = { position: "absolute", left: "50%", top: "50%", pointerEvents: "none", maxWidth: "none", display: "block",
    transform: `translate(-50%, -50%) rotate(${p.rot}deg)` };
  return odd(p) ? { ...base, width: `${(100 * p.w) / p.h}cqw`, height: "100cqw" } : { ...base, width: "100%", height: "100%" };
};

// pictures made in the browser: signatures (transparent PNG)
const todayLabel = () => new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
const measureText = (text, size) => {
  const ctx = document.createElement("canvas").getContext("2d");
  ctx.font = `${size}px Arial, Helvetica, sans-serif`;
  return ctx.measureText(text).width;
};
const PLACE_HINT = {
  signature: "Click on the page where you want your signature.",
  initials: "Click on the page where you want your initials.",
  name: "Click on the page where you want your name.",
  date: "Click on the page where you want the date.",
};
const FIELD_ICON = {
  signature: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 19l1-4 9-9 3 3-9 9zM13 7l3 3M4 22h7"/></svg>,
  initials: <span className="ep-ab">AB</span>,
  name: <span className="ep-tt">T</span>,
  date: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 6h14v14H5zM5 10h14M9 4v4M15 4v4M9 14h.01M12 14h.01M15 14h.01M9 17h.01M12 17h.01"/></svg>,
};
const toBlob = (canvas) => new Promise((res) => canvas.toBlob(res, "image/png"));
async function trimmedPng(canvas) {
  const ctx = canvas.getContext("2d");
  const { width, height } = canvas;
  const d = ctx.getImageData(0, 0, width, height).data;
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (d[(y * width + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  if (x1 < 0) return null;
  const pad = 6, w = x1 - x0 + 1 + pad * 2, h = y1 - y0 + 1 + pad * 2;
  const out = document.createElement("canvas");
  out.width = w; out.height = h;
  out.getContext("2d").drawImage(canvas, x0 - pad, y0 - pad, w, h, 0, 0, w, h);
  return { blob: await toBlob(out), ar: w / h };
}

function SignDialog({ onDone, onClose, title = "Add your signature", placeholder = "Type your name" }) {
  const [tab, setTab] = useState("draw");
  const [typed, setTyped] = useState("");
  const [fontIdx, setFontIdx] = useState(0);
  const [ink, setInk] = useState("#111827");
  const pad = useRef(null);
  const down = useRef(false);
  const FONTS = ["'Brush Script MT', 'Segoe Script', cursive", "'Segoe Script', 'Lucida Handwriting', cursive", "'Lucida Handwriting', cursive", "cursive"];

  const pos = (e) => {
    const r = pad.current.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * pad.current.width, ((e.clientY - r.top) / r.height) * pad.current.height];
  };
  const start = (e) => {
    down.current = true;
    pad.current.setPointerCapture(e.pointerId);
    const ctx = pad.current.getContext("2d");
    const [x, y] = pos(e);
    ctx.strokeStyle = ink; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 0.01, y); ctx.stroke();
  };
  const move = (e) => {
    if (!down.current) return;
    const ctx = pad.current.getContext("2d");
    const [x, y] = pos(e);
    ctx.lineTo(x, y); ctx.stroke();
  };
  const clear = () => pad.current.getContext("2d").clearRect(0, 0, pad.current.width, pad.current.height);

  const finish = async () => {
    let canvas = pad.current;
    if (tab === "type") {
      if (!typed.trim()) return;
      canvas = document.createElement("canvas");
      canvas.width = 900; canvas.height = 240;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = ink; ctx.font = `110px ${FONTS[fontIdx]}`; ctx.textBaseline = "middle";
      ctx.fillText(typed, 30, 120, 840);
    }
    const png = await trimmedPng(canvas);
    if (png) onDone(png);
  };

  return (
    <div className="ep-modal-back" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ep-modal" role="dialog" aria-label={title}>
        <h2>{title}</h2>
        <div className="ep-tabs">
          <button type="button" className={tab === "draw" ? "is-on" : ""} onClick={() => setTab("draw")}>Draw</button>
          <button type="button" className={tab === "type" ? "is-on" : ""} onClick={() => setTab("type")}>Type</button>
        </div>
        {tab === "draw" ? (
          <canvas ref={pad} width={900} height={300} className="ep-pad" onPointerDown={start} onPointerMove={move}
            onPointerUp={() => (down.current = false)} />
        ) : (
          <div>
            <input className="ep-text" autoFocus placeholder={placeholder} value={typed} onChange={(e) => setTyped(e.target.value)} />
            <div className="ep-fonts">
              {FONTS.map((f, i) => (
                <button type="button" key={i} className={i === fontIdx ? "is-on" : ""} style={{ fontFamily: f }} onClick={() => setFontIdx(i)}>
                  {typed || "Your name"}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="ep-modal-row">
          <label className="ep-ink">Ink
            <input type="color" value={ink} onChange={(e) => setInk(e.target.value)} />
          </label>
          {tab === "draw" && <button type="button" className="ep-link2" onClick={clear}>Clear</button>}
          <span style={{ flex: 1 }} />
          <button type="button" className="ep-cancel" onClick={onClose}>Cancel</button>
          <button type="button" className="ep-ok" onClick={finish}>Add to page</button>
        </div>
      </div>
    </div>
  );
}

function DetailsDialog({ initial, onSave, onClose }) {
  const [d, setD] = useState(initial);
  return (
    <div className="ep-modal-back" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ep-modal" role="dialog" aria-label="Your details">
        <h2>Your details</h2>
        <label className="ep-f">Your name
          <input className="ep-text" autoFocus value={d.name} maxLength={60} onChange={(e) => setD({ ...d, name: e.target.value })} />
        </label>
        <label className="ep-f">Your email (optional)
          <input className="ep-text" type="email" value={d.email} maxLength={80} onChange={(e) => setD({ ...d, email: e.target.value })} />
        </label>
        <p className="ep-note">Your details stay on this device. Your name is used for the Name field.</p>
        <div className="ep-modal-row">
          <span style={{ flex: 1 }} />
          <button type="button" className="ep-cancel" onClick={onClose}>Cancel</button>
          <button type="button" className="ep-ok" disabled={!d.name.trim()} onClick={() => onSave({ name: d.name.trim(), email: d.email.trim() })}>Save</button>
        </div>
      </div>
    </div>
  );
}

function WatermarkDialog({ initial, onSave, onRemove, onClose }) {
  const [w, setW] = useState(initial || { text: "CONFIDENTIAL", size: 60, color: "#888888", opacity: 30, angle: 45, layout: "center", position: "over" });
  const set = (ch) => setW((v) => ({ ...v, ...ch }));
  return (
    <div className="ep-modal-back" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ep-modal" role="dialog" aria-label="Watermark">
        <h2>Watermark</h2>
        <label className="ep-f">Text
          <input className="ep-text" value={w.text} maxLength={60} onChange={(e) => set({ text: e.target.value })} />
        </label>
        <div className="ep-two">
          <label className="ep-f">Size
            <input className="ep-text" type="number" min="10" max="200" value={w.size} onChange={(e) => set({ size: clamp(+e.target.value || 60, 10, 200) })} />
          </label>
          <label className="ep-f">Opacity (%)
            <input className="ep-text" type="number" min="5" max="100" value={w.opacity} onChange={(e) => set({ opacity: clamp(+e.target.value || 30, 5, 100) })} />
          </label>
        </div>
        <div className="ep-two">
          <label className="ep-f">Direction
            <select className="ep-text" value={w.angle} onChange={(e) => set({ angle: +e.target.value })}>
              <option value={45}>Diagonal</option><option value={0}>Straight</option>
            </select>
          </label>
          <label className="ep-f">Layout
            <select className="ep-text" value={w.layout} onChange={(e) => set({ layout: e.target.value })}>
              <option value="center">One in the middle</option><option value="tile">Repeated</option>
            </select>
          </label>
        </div>
        <div className="ep-two">
          <label className="ep-f">Place it
            <select className="ep-text" value={w.position} onChange={(e) => set({ position: e.target.value })}>
              <option value="over">On top of the page</option><option value="behind">Behind the page</option>
            </select>
          </label>
          <label className="ep-f">Colour
            <input className="ep-text" type="color" value={w.color} onChange={(e) => set({ color: e.target.value })} style={{ padding: 3, height: 42 }} />
          </label>
        </div>
        <p className="ep-note">It is added to every page when you download.</p>
        <div className="ep-modal-row">
          {initial && <button type="button" className="ep-link2" onClick={onRemove}>Remove watermark</button>}
          <span style={{ flex: 1 }} />
          <button type="button" className="ep-cancel" onClick={onClose}>Cancel</button>
          <button type="button" className="ep-ok" disabled={!w.text.trim()} onClick={() => onSave({ ...w, text: w.text.trim() })}>Apply</button>
        </div>
      </div>
    </div>
  );
}

export default function EditPdf({ mode = "edit" }) {
  const [file, setFile] = useState(null);
  const [pages, setPages] = useState([]);   // { id, src, rot, img, w, h, lines }  src = page number in the PDF, null = blank page
  const [items, setItems] = useState([]);
  const [wm, setWm] = useState(null);
  const [past, setPast] = useState([]);
  const [future, setFuture] = useState([]);
  const [tool, setTool] = useState("select");
  const [menu, setMenu] = useState("");
  const [dialog, setDialog] = useState("");
  const [style, setStyle] = useState({ stroke: "#111827", fc: "#6c63ff", tcolor: "#111827", size: 12, sw: 2, fill: false, fam: "sans",
    bold: false, italic: false, ul: false, st: false, align: "left", lh: 1.2, ls: 0, hs: 1 });
  const [selected, setSelected] = useState(null);
  const [focusId, setFocusId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [zoom, setZoom] = useState(100);
  const [showPanel, setShowPanel] = useState(() => window.innerWidth > 900);
  const [current, setCurrent] = useState(0);
  const [top, setTop] = useState(74);
  const [q, setQ] = useState("");
  const [hitIdx, setHitIdx] = useState(0);
  const counter = useRef(0);
  const pidc = useRef(0);
  const blank = useRef({ w: 595, h: 842 });
  const creating = useRef(null);
  const drag = useRef(null);
  const pan = useRef(null);
  const scroller = useRef(null);
  const pageEls = useRef([]);
  const imgInput = useRef(null);
  const savedFc = useRef("#6c63ff");
  const [signMode, setSignMode] = useState(null);   // e-Sign page: null = ask first, "you" = sign it yourself, "others" = not available yet
  const [saved, setSaved] = useState({ signature: null, initials: null });
  const [placing, setPlacing] = useState(null);
  const [me, setMe] = useState(() => {
    try { return JSON.parse(localStorage.getItem("bp_sign_me")) || { name: "", email: "" }; } catch { return { name: "", email: "" }; }
  });
  const [afterDetails, setAfterDetails] = useState(false);
  const origCount = useRef(0);

  const pageById = (id) => pages.find((p) => p.id === id);

  // the editor fills the screen under the navigation bar
  useLayoutEffect(() => {
    const measure = () => {
      const h = document.querySelector(".bp-header");
      if (h) setTop(Math.round(h.getBoundingClientRect().bottom));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [file]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  // a new text box or comment gets the keyboard focus after the click that made it has finished
  useEffect(() => {
    if (focusId == null) return;
    const t = setTimeout(() => document.querySelector('[data-focus="1"]')?.focus(), 40);
    return () => clearTimeout(t);
  }, [focusId]);

  useEffect(() => {
    const close = (e) => { if (!e.target.closest(".ep-menu-wrap")) setMenu(""); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  // ---------- history (items, pages and watermark together) ----------
  const snap = () => ({ items, pages, wm });
  const push = () => { setPast((p) => [...p.slice(-29), snap()]); setFuture([]); };
  const restore = (s) => { setItems(s.items); setPages(s.pages); setWm(s.wm); setSelected(null); };
  const undo = () => {
    if (!past.length) return;
    setFuture((f) => [...f, snap()]);
    restore(past[past.length - 1]);
    setPast(past.slice(0, -1));
  };
  const redo = () => {
    if (!future.length) return;
    setPast((p) => [...p, snap()]);
    restore(future[future.length - 1]);
    setFuture(future.slice(0, -1));
  };
  const patch = (id, ch) => setItems((l) => l.map((i) => (i.id === id ? { ...i, ...ch } : i)));
  const remove = (id) => { push(); setItems((l) => l.filter((i) => i.id !== id)); setSelected(null); };

  useEffect(() => {
    const onKey = (e) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      if ((e.key === "Delete" || e.key === "Backspace") && selected) { e.preventDefault(); remove(selected); }
      else if (e.key === "Escape") { setSelected(null); setMenu(""); setPlacing(null); }
      else if ((e.ctrlKey || e.metaKey) && k === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
      else if ((e.ctrlKey || e.metaKey) && (k === "y" || (k === "z" && e.shiftKey))) { e.preventDefault(); redo(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const loadPdf = async (f) => {
    if (!f) return;
    if (!f.name.toLowerCase().endsWith(".pdf")) return setError("Please choose a PDF file");
    if (f.size > MAX_FILE) return setError("File is larger than 20 MB");
    setError(""); setBusy("Loading pages...");
    try {
      const body = new FormData();
      body.append("file", f);
      const res = await fetch(`${API}/tools/pdf-edit-info`, { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Preview failed");
      blank.current = { w: data.pages[0].w, h: data.pages[0].h };
      origCount.current = data.pages.length;
      setFile(f);
      setPages(data.pages.map((p, i) => ({ ...p, id: ++pidc.current, src: i, rot: 0 })));
      setItems([]); setPast([]); setFuture([]); setSelected(null); setCurrent(0); setWm(null); setQ(""); setSignMode(null); setPlacing(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };

  const selectTool = (t) => {
    setTool(t);
    setMenu("");
    setSelected(null);
    if (t === "highlight" && tool !== "highlight") { savedFc.current = style.fc; setStyle((s) => ({ ...s, fc: "#ffe600" })); }
    else if (t !== "highlight" && tool === "highlight") setStyle((s) => ({ ...s, fc: savedFc.current }));
  };

  const isText = (i) => i && (i.type === "text" || i.type === "replace");

  // when an item is selected, show its settings in the toolbar
  const choose = (it) => {
    setSelected(it.id);
    if (isText(it)) {
      setStyle((s) => ({ ...s, tcolor: it.color, size: Math.round(it.size * 10) / 10, ...parseFont(it.font),
        ul: !!it.ul, st: !!it.st, align: it.align || "left", lh: it.lh || 1.2, ls: it.ls || 0, hs: it.hs || 1 }));
    } else if (it.type === "highlight") {
      setStyle((s) => ({ ...s, fc: it.color }));
    } else if (it.type === "rect" || it.type === "ellipse") {
      setStyle((s) => ({ ...s, stroke: it.color, fc: it.fc || s.fc, sw: it.sw ?? s.sw, fill: !!it.fill }));
    } else if (it.color) {
      setStyle((s) => ({ ...s, stroke: it.color, sw: it.sw ?? s.sw }));
    }
  };

  const changeStyle = (ch) => {
    const next = { ...style, ...ch };
    if ("fc" in ch && items.find((i) => i.id === selected && (i.type === "rect" || i.type === "ellipse"))) next.fill = true;
    setStyle(next);
    const it = items.find((i) => i.id === selected);
    if (!it) return;
    const p = {};
    if (isText(it)) {
      Object.assign(p, { color: next.tcolor, size: next.size, font: fontCode(next.fam, next.bold, next.italic),
        ul: next.ul, st: next.st, ls: next.ls, lh: next.lh, hs: next.hs });
      if (it.type === "text") p.align = next.align;
    } else if (it.type === "highlight") p.color = next.fc;
    else if (it.type === "rect" || it.type === "ellipse") Object.assign(p, { color: next.stroke, fc: next.fc, sw: next.sw, fill: next.fill });
    else if (SHAPES.includes(it.type)) Object.assign(p, { color: "fc" in ch ? next.fc : next.stroke, sw: next.sw });
    patch(it.id, p);
  };
  const changeOpacity = (pct) => {
    const it = items.find((i) => i.id === selected);
    if (it) patch(it.id, { op: pct / 100 });
  };

  const selText = () => {
    const it = items.find((i) => i.id === selected);
    if (!isText(it)) { setToast("Click a text box first."); return null; }
    return it;
  };
  // lists and indent change the text itself, so what you see is what is saved
  const toggleList = (marker, numbered) => {
    setMenu("");
    const it = selText();
    if (!it) return;
    push();
    const lines = it.text.split("\n");
    const filled = lines.filter((l) => l.trim());
    const all = filled.length > 0 && filled.every((l) => MARK.test(l));
    let n = 0;
    const next = lines.map((l) => {
      if (!l.trim()) return l;
      const bare = l.replace(MARK, "$1");
      if (all) return bare;
      n += 1;
      const m = numbered ? (marker === "a." ? String.fromCharCode(96 + ((n - 1) % 26) + 1) + "." : marker === "1)" ? n + ")" : n + ".") : marker;
      return `${m} ${bare}`;
    });
    patch(it.id, { text: next.join("\n") });
  };
  const paragraphSpace = (add) => {
    setMenu("");
    const it = selText();
    if (!it) return;
    push();
    const lines = it.text.split("\n");
    const out = add
      ? lines.flatMap((l, k) => (l.trim() && k < lines.length - 1 && lines[k + 1].trim() ? [l, ""] : [l]))
      : lines.filter((l) => l.trim());
    patch(it.id, { text: out.join("\n") });
  };
  // ---------- creating items ----------
  const frac = (e, el) => {
    const r = el.getBoundingClientRect();
    return [clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1)];
  };
  const makeDraft = (pid, x, y) => {
    const kind = tool === "edit" ? "text" : tool;
    const common = { id: "draft", page: pid, color: kind === "highlight" ? style.fc : style.stroke, sw: style.sw };
    if (kind === "draw") return { ...common, type: "draw", pts: [[x, y]] };
    if (kind === "line" || kind === "arrow") return { ...common, type: kind, x1: x, y1: y, x2: x, y2: y };
    return { ...common, type: kind, x, y, w: 0, h: 0, size: style.size, font: fontCode(style.fam, style.bold, style.italic),
      text: "", fill: style.fill, fc: style.fc, align: style.align, lh: style.lh, ls: style.ls, hs: style.hs, ul: style.ul, st: style.st };
  };
  const addItem = (item) => {
    push();
    setItems((l) => [...l, item]);
    setSelected(item.id);
  };
  const placeField = (e, pg) => {
    const [x, y] = frac(e, e.currentTarget);
    const v = view(pg);
    const kind = placing;
    setPlacing(null);
    if (kind === "signature" || kind === "initials") {
      const sv = saved[kind];
      if (!sv) return;
      const w = kind === "signature" ? 0.25 : 0.1;
      const h = Math.min((w * v.w) / sv.ar / v.h, 0.5);
      addItem({ id: ++counter.current, type: "image", page: pg.id, x: clamp(x - w / 2, 0, 1 - w), y: clamp(y - h / 2, 0, 1 - h),
        w, h, blob: sv.blob, ar: sv.ar, url: sv.url });
      return;
    }
    const label = kind === "name" ? me.name : todayLabel();
    const size = 14;
    const w = Math.min((measureText(label, size) + 6) / v.w, 1);
    const h = Math.min((size * 1.6) / v.h, 1);
    addItem({ id: ++counter.current, type: "text", page: pg.id, x: clamp(x - w / 2, 0, 1 - w), y: clamp(y - h / 2, 0, 1 - h), w, h,
      text: label, size, color: "#111827", font: "helv", align: "left", lh: 1.2, ls: 0, hs: 1, ul: false, st: false });
  };
  const startField = (kind) => {
    setMenu("");
    if ((kind === "signature" || kind === "initials") && !saved[kind]) return setDialog(kind === "signature" ? "sig-new" : "ini-new");
    if (kind === "name" && !me.name.trim()) { setAfterDetails(true); return setDialog("details"); }
    setPlacing(placing === kind ? null : kind);
  };
  const saveField = (kind, png) => {
    const url = URL.createObjectURL(png.blob);
    setSaved((sv) => ({ ...sv, [kind]: { blob: png.blob, ar: png.ar, url } }));
    setDialog("");
    setPlacing(kind);
  };
  const saveDetails = (d) => {
    setMe(d);
    try { localStorage.setItem("bp_sign_me", JSON.stringify(d)); } catch { /* storage is optional */ }
    setDialog("");
    if (afterDetails) { setAfterDetails(false); setPlacing("name"); }
  };
  const finishSign = async () => {
    if (!items.some((i) => i.type === "image" || i.type === "text")) return setError("Place your signature or another field on the page first");
    await save();
  };

  const onPageDown = (e, pg) => {
    if (placing) { placeField(e, pg); return; }
    if (tool === "select" || tool === "hand") {
      if (tool === "select") setSelected(null);
      return;
    }
    const [x, y] = frac(e, e.currentTarget);
    if (tool === "note") {
      const v = view(pg), w = 0.03;
      const item = { id: ++counter.current, type: "note", page: pg.id, x: Math.min(x, 1 - w), y: Math.min(y, 0.95), w, h: (w * v.w) / v.h, text: "" };
      addItem(item);
      setFocusId(item.id);
      setTool("select");
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    creating.current = { x0: x, y0: y };
    setDraft(makeDraft(pg.id, x, y));
    setSelected(null);
  };
  const onPageMove = (e) => {
    const c = creating.current;
    if (!c) return;
    const [x, y] = frac(e, e.currentTarget);
    setDraft((d) => {
      if (!d) return d;
      if (d.type === "draw") {
        const last = d.pts[d.pts.length - 1];
        if (Math.hypot(x - last[0], y - last[1]) < 0.002) return d;
        return { ...d, pts: [...d.pts, [x, y]] };
      }
      if (d.type === "line" || d.type === "arrow") return { ...d, x2: x, y2: y };
      return { ...d, x: Math.min(c.x0, x), y: Math.min(c.y0, y), w: Math.abs(x - c.x0), h: Math.abs(y - c.y0) };
    });
  };
  const onPageUp = () => {
    if (!creating.current) return;
    creating.current = null;
    const d = draft;
    setDraft(null);
    if (!d) return;
    const pg = pageById(d.page);
    const v = view(pg);
    let item = null;
    if (d.type === "draw") {
      if (d.pts.length > 2) item = { ...d, id: ++counter.current };
    } else if (d.type === "line") {
      if (Math.hypot(d.x2 - d.x1, d.y2 - d.y1) > 0.01) item = { ...d, id: ++counter.current };
    } else if (d.type === "arrow") {
      if (Math.hypot(d.x2 - d.x1, d.y2 - d.y1) > 0.01) {
        item = { id: ++counter.current, type: "draw", page: d.page, color: d.color, sw: d.sw, pts: arrowPts(d.x1, d.y1, d.x2, d.y2, v) };
      }
    } else if (d.type === "check" || d.type === "cross") {
      let b = { x: d.x, y: d.y, w: d.w, h: d.h };
      if (b.w < 0.015 || b.h < 0.015) {      // a simple click makes a small square mark
        const w = Math.min(0.05, 1 - d.x);
        b = { x: d.x, y: d.y, w, h: Math.min((w * v.w) / v.h, 1 - d.y) };
      }
      item = { id: ++counter.current, type: "draw", page: d.page, color: d.color, sw: d.sw, pts: glyphPts(d.type, b) };
    } else {
      let b = { ...d };
      if (b.type === "text") {
        b.color = style.tcolor;
        if (b.w < 0.02 || b.h < 0.01) {
          b.w = Math.min(0.3, 1 - b.x);
          b.h = Math.min((style.size * 2.2) / v.h, 1 - b.y);
        }
      }
      if (b.w > 0.01 && b.h > 0.005) item = { ...b, id: ++counter.current };
    }
    if (!item) return;
    push();
    if (item.type === "crop") setItems((l) => [...l.filter((i) => !(i.type === "crop" && i.page === item.page)), item]);
    else setItems((l) => [...l, item]);
    setSelected(item.id);
    if (item.type === "text") { setFocusId(item.id); if (tool !== "edit") setTool("select"); }
  };

  const editLine = (pg, ln, key) => {
    push();
    const it = { id: ++counter.current, type: "replace", lineKey: key, orig: ln.text, page: pg.id,
      x: ln.x, y: ln.y, w: ln.w, h: ln.h, ox: ln.ox, oy: ln.oy,
      text: ln.text, size: ln.size, color: ln.color, font: ln.font, ul: false, st: false, ls: 0, hs: 1 };
    setItems((l) => [...l, it]);
    choose(it);
    setFocusId(it.id);
  };

  // ---------- pictures, signatures and stamps ----------
  const addImageItem = (blob, ar, widthFrac) => {
    const pg = pages[current] || pages[0];
    const v = view(pg);
    let w = widthFrac, h = (w * v.w) / ar / v.h;
    if (h > 0.9) { h = 0.9; w = (h * ar * v.h) / v.w; }
    addItem({ id: ++counter.current, type: "image", page: pg.id, x: (1 - w) / 2, y: (1 - h) / 2, w, h, blob, ar, url: URL.createObjectURL(blob) });
    setTool("select");
  };
  const pickImage = async (f) => {
    if (!f) return;
    if (!/^image\/(png|jpeg|webp|gif|bmp)$/.test(f.type)) return setError("Please choose a PNG or JPG image");
    if (f.size > MAX_IMAGE) return setError("The image is larger than 5 MB");
    try {
      const bmp = await createImageBitmap(f);
      addImageItem(f, bmp.width / bmp.height, 0.3);
    } catch {
      setError("This image could not be opened");
    }
  };
  // ---------- move / resize ----------
  const startMove = (e, it) => {
    if (tool !== "select") return;
    e.stopPropagation();
    choose(it);
    e.currentTarget.setPointerCapture(e.pointerId);
    const box = e.currentTarget.closest("[data-page]").getBoundingClientRect();
    drag.current = { mode: "move", id: it.id, box, w: it.w, h: it.h, pushed: false,
      dx: (e.clientX - box.left) / box.width - it.x, dy: (e.clientY - box.top) / box.height - it.y };
  };
  const startResize = (e, it, v) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const box = e.currentTarget.closest("[data-page]").getBoundingClientRect();
    drag.current = { mode: "resize", id: it.id, box, x: it.x, y: it.y, pushed: false, ar: it.type === "image" ? it.ar : 0, vw: v.w, vh: v.h };
  };
  const moveDrag = (e) => {
    const d = drag.current;
    if (!d) return;
    if (!d.pushed) { push(); d.pushed = true; }
    const px = (e.clientX - d.box.left) / d.box.width;
    const py = (e.clientY - d.box.top) / d.box.height;
    if (d.mode === "move") patch(d.id, { x: clamp(px - d.dx, 0, 1 - d.w), y: clamp(py - d.dy, 0, 1 - d.h) });
    else if (d.ar) {      // pictures keep their shape
      let w = clamp(px - d.x, 0.03, 1 - d.x);
      let h = (w * d.vw) / d.ar / d.vh;
      if (d.y + h > 1) { h = 1 - d.y; w = (h * d.ar * d.vh) / d.vw; }
      patch(d.id, { w, h });
    } else patch(d.id, { w: clamp(px - d.x, 0.02, 1 - d.x), h: clamp(py - d.y, 0.01, 1 - d.y) });
  };
  const endDrag = () => (drag.current = null);

  // ---------- hand tool, page list, search ----------
  const panDown = (e) => {
    if (tool !== "hand") return;
    const s = scroller.current;
    pan.current = { x: e.clientX, y: e.clientY, l: s.scrollLeft, t: s.scrollTop };
    s.setPointerCapture(e.pointerId);
  };
  const panMove = (e) => {
    const p = pan.current;
    if (!p) return;
    scroller.current.scrollLeft = p.l - (e.clientX - p.x);
    scroller.current.scrollTop = p.t - (e.clientY - p.y);
  };
  const panUp = () => (pan.current = null);

  const onScroll = () => {
    const s = scroller.current;
    if (!s) return;
    const topY = s.getBoundingClientRect().top + 90;
    let cur = 0;
    pageEls.current.forEach((el, i) => { if (el && el.getBoundingClientRect().top <= topY) cur = i; });
    setCurrent(cur);
  };
  const jump = (i) => {
    const k = clamp(i, 0, pages.length - 1);
    pageEls.current[k]?.scrollIntoView({ behavior: "smooth", block: "start" });
    setCurrent(k);
  };

  const hits = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    const out = [];
    pages.forEach((p) => {
      if (p.src === null || p.rot !== 0) return;
      p.lines.forEach((ln, li) => { if (ln.text.toLowerCase().includes(s)) out.push({ page: p.id, li }); });
    });
    return out;
  }, [q, pages]);
  const gotoHit = (n) => {
    if (!hits.length) return;
    const k = (n + hits.length) % hits.length;
    setHitIdx(k);
    jump(pages.findIndex((p) => p.id === hits[k].page));
  };

  // ---------- page list actions ----------
  const dupPage = (id) => {
    if (pages.length >= MAX_PAGES_OUT) return setError(`A PDF can have up to ${MAX_PAGES_OUT} pages here`);
    push();
    const i = pages.findIndex((p) => p.id === id);
    const nid = ++pidc.current;
    const copies = items.filter((it) => it.page === id).map((it) => ({ ...it, id: ++counter.current, page: nid,
      lineKey: it.lineKey ? it.lineKey.replace(/^\d+-/, `${nid}-`) : undefined }));
    setPages([...pages.slice(0, i + 1), { ...pages[i], id: nid }, ...pages.slice(i + 1)]);
    setItems((l) => [...l, ...copies]);
    setSelected(null);
  };
  const rotatePage = (id, dir) => {
    if (items.some((it) => it.page === id)) return setToast("Rotate a page before you edit it, or remove its changes first.");
    push();
    setPages(pages.map((p) => (p.id === id ? { ...p, rot: (p.rot + dir + 360) % 360 } : p)));
  };
  const deletePage = (id) => {
    if (pages.length <= 1) return setToast("A PDF needs at least one page.");
    push();
    setPages(pages.filter((p) => p.id !== id));
    setItems((l) => l.filter((it) => it.page !== id));
    setSelected(null);
  };
  const addBlank = (afterIndex) => {
    if (pages.length >= MAX_PAGES_OUT) return setError(`A PDF can have up to ${MAX_PAGES_OUT} pages here`);
    push();
    const np = { id: ++pidc.current, src: null, rot: 0, img: null, w: blank.current.w, h: blank.current.h, lines: [] };
    setPages([...pages.slice(0, afterIndex + 1), np, ...pages.slice(afterIndex + 1)]);
  };

  // ---------- save, share ----------

  const buildPdf = async () => {
    const planChanged = pages.length !== origCount.current || pages.some((p, i) => p.src !== i || p.rot !== 0);
    const at = new Map(pages.map((p, i) => [p.id, i + 1]));
    const blobs = [];
    const ops = [];
    for (const i of items) {
      const base = { type: i.type, page: at.get(i.page) };
      if (!base.page) continue;
      if (i.type === "text") {
        if (i.text.trim()) ops.push({ ...base, x: i.x, y: i.y, w: i.w, h: i.h, text: i.text, size: i.size, color: i.color, font: i.font,
          align: i.align || "left", lh: i.lh || 1.2, ls: i.ls || 0, hs: i.hs || 1, ul: !!i.ul, st: !!i.st, op: i.op ?? 1 });
      } else if (i.type === "replace") {
        if (i.text !== i.orig) ops.push({ ...base, x: i.x, y: i.y, w: i.w, h: i.h, ox: i.ox, oy: i.oy, text: i.text, size: i.size, color: i.color,
          font: i.font, ls: i.ls || 0, hs: i.hs || 1, ul: !!i.ul, st: !!i.st, op: i.op ?? 1 });
      } else if (i.type === "whiteout" || i.type === "redact" || i.type === "crop") ops.push({ ...base, x: i.x, y: i.y, w: i.w, h: i.h });
      else if (i.type === "highlight") ops.push({ ...base, x: i.x, y: i.y, w: i.w, h: i.h, color: i.color, op: i.op ?? 0.35 });
      else if (i.type === "rect" || i.type === "ellipse") ops.push({ ...base, x: i.x, y: i.y, w: i.w, h: i.h, color: i.color, fc: i.fc || i.color, sw: i.sw, fill: !!i.fill, op: i.op ?? 1 });
      else if (i.type === "line") ops.push({ ...base, x1: i.x1, y1: i.y1, x2: i.x2, y2: i.y2, color: i.color, sw: i.sw, op: i.op ?? 1 });
      else if (i.type === "draw") ops.push({ ...base, pts: i.pts, color: i.color, sw: i.sw, op: i.op ?? 1 });
      else if (i.type === "note") { if (i.text.trim()) ops.push({ ...base, x: i.x, y: i.y, text: i.text }); }
      else if (i.type === "image") {
        let k = blobs.indexOf(i.blob);
        if (k < 0) { blobs.push(i.blob); k = blobs.length - 1; }
        ops.push({ ...base, x: i.x, y: i.y, w: i.w, h: i.h, ref: k, op: i.op ?? 1 });
      }
    }
    if (wm) ops.push({ type: "watermark", ...wm });
    if (!ops.length && !planChanged) { setError("Make a change first"); return null; }
    setBusy("Applying your changes..."); setError("");
    try {
      const body = new FormData();
      body.append("file", file);
      body.append("ops", JSON.stringify(ops));
      if (planChanged) body.append("plan", JSON.stringify(pages.map((p) => ({ src: p.src, rot: p.rot }))));
      blobs.forEach((b, k) => body.append("images", b, `image${k}.png`));
      const res = await fetch(`${API}/tools/edit-pdf`, { method: "POST", body });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(typeof data.detail === "string" ? data.detail : "Request failed");
      }
      return { blob: await res.blob(), name: file.name.replace(/\.[^.]+$/, "") + (mode === "sign" ? "_signed.pdf" : "_edited.pdf") };
    } catch (e) {
      setError(e.message);
      return null;
    } finally {
      setBusy("");
    }
  };
  const download = (r) => {
    const url = URL.createObjectURL(r.blob);
    const a = document.createElement("a");
    a.href = url; a.download = r.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  const save = async () => {
    const r = await buildPdf();
    if (!r) return;
    download(r);
    setToast("Downloaded " + r.name);
  };
  const share = async () => {
    const r = await buildPdf();
    if (!r) return;
    const f = new File([r.blob], r.name, { type: "application/pdf" });
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      try { await navigator.share({ files: [f], title: r.name }); }
      catch (e) { if (e.name !== "AbortError") setError("The file could not be shared"); }
    } else {
      download(r);
      setToast("Sharing is not available in this browser, so the file was downloaded instead.");
    }
  };

  const closeFile = () => {
    items.forEach((i) => i.url && i.url !== saved.signature?.url && i.url !== saved.initials?.url && URL.revokeObjectURL(i.url));
    setSignMode(null); setPlacing(null);
    setFile(null); setPages([]); setItems([]); setPast([]); setFuture([]); setSelected(null);
    setError(""); setTool("select"); setMenu(""); setDialog(""); setWm(null);
  };

  /* ---------- screens ---------- */
  if (!file) {
    return (
      <div>
        <FileDrop accept=".pdf" onFiles={(f) => loadPdf(f[0])} hint="Max 20 MB and 20 pages" />
        {busy && <p>{busy}</p>}
        {error && <p style={{ color: "red" }}>{error}</p>}
      </div>
    );
  }

  const drawingTool = !["select", "edit", "hand"].includes(tool);
  const shapeActive = SHAPE_TOOLS.includes(tool);
  const activeHit = hits[hitIdx];

  const hbtn = { position: "absolute", width: 22, height: 22, background: "#fff", border: "1px solid #6c63ff",
    borderRadius: 4, textAlign: "center", lineHeight: "20px", fontSize: 13, touchAction: "none" };

  const renderBox = (i, v) => {
    const isSel = selected === i.id;
    const txt = isText(i);
    const cq = (pt) => `${(pt / v.w) * 100}cqw`;
    const ring = isSel ? "2px solid #4f46e5" : "none";
    let look = {};
    if (i.type === "whiteout") look = { background: "#fff", outline: isSel ? ring : "1px dashed #9aa0b5" };
    else if (i.type === "redact") look = { background: "#000", outline: ring };
    else if (i.type === "crop") look = { outline: "2px dashed #6c63ff", background: "transparent" };
    else if (i.type === "highlight") look = { background: rgba(i.color, i.op ?? 0.35), outline: ring };
    else if (i.type === "image") look = { outline: isSel ? ring : "none" };
    else if (i.type === "note") look = { background: "#ffd54a", border: "1px solid #c79a00", borderRadius: 4, outline: ring };
    else if (i.type === "rect" || i.type === "ellipse") {
      look = { border: `${cq(i.sw)} solid ${i.color}`, background: i.fill ? i.fc || i.color : "transparent",
        borderRadius: i.type === "ellipse" ? "50%" : 0, outline: ring, outlineOffset: 2 };
    } else {
      look = { background: i.type === "replace" ? "#fff" : "transparent", outline: isSel ? ring : "1px dashed #9aa0b5" };
    }
    const interactive = tool === "select" || (tool === "edit" && txt);
    const fade = ["text", "replace", "image", "rect", "ellipse"].includes(i.type) ? i.op ?? 1 : 1;
    const hs = i.hs || 1;
    const wrapperHandlers = txt
      ? { onPointerDown: (e) => { e.stopPropagation(); choose(i); } }
      : { onPointerDown: (e) => startMove(e, i), onPointerMove: moveDrag, onPointerUp: endDrag };
    const drag3 = { onPointerMove: moveDrag, onPointerUp: endDrag };

    return (
      <div key={i.id} {...wrapperHandlers}
        style={{ position: "absolute", left: `${i.x * 100}%`, top: `${i.y * 100}%`, width: `${i.w * 100}%`,
          height: `${i.h * 100}%`, boxSizing: "border-box", pointerEvents: interactive ? "auto" : "none",
          cursor: !txt && tool === "select" ? "move" : "default", touchAction: "none", opacity: fade, ...look }}>
        {i.type === "text" && (
          <textarea data-focus={focusId === i.id ? "1" : undefined} value={i.text} placeholder="Type here"
            onChange={(e) => patch(i.id, { text: e.target.value })}
            onPointerDown={(e) => { e.stopPropagation(); choose(i); }}
            style={{ width: `${100 / hs}%`, height: "100%", transform: hs === 1 ? undefined : `scaleX(${hs})`, transformOrigin: "0 0",
              border: "none", outline: "none", resize: "none",
              background: "transparent", padding: 0, margin: 0, boxSizing: "border-box", overflow: "hidden",
              lineHeight: i.lh || 1.2, letterSpacing: `${i.ls || 0}em`, textAlign: i.align || "left", textDecoration: decoration(i),
              whiteSpace: "pre-wrap", fontSize: cq(i.size), color: i.color, ...cssFont(i.font) }} />
        )}
        {i.type === "replace" && (
          <input data-focus={focusId === i.id ? "1" : undefined} value={i.text}
            onChange={(e) => patch(i.id, { text: e.target.value })}
            onPointerDown={(e) => { e.stopPropagation(); choose(i); }}
            style={{ position: "absolute", left: 0, top: 0, height: "100%", boxSizing: "border-box",
              width: `${Math.max(i.w * 100, ((i.text.length * i.size * 0.55) / v.w) * 100)}cqw`,
              transform: hs === 1 ? undefined : `scaleX(${hs})`, transformOrigin: "0 0",
              border: "none", outline: "none", background: "#fff", padding: 0, margin: 0,
              letterSpacing: `${i.ls || 0}em`, textDecoration: decoration(i),
              fontSize: cq(i.size), color: i.color, ...cssFont(i.font) }} />
        )}
        {i.type === "image" && <img src={i.url} alt="" draggable={false} style={{ width: "100%", height: "100%", display: "block", pointerEvents: "none" }} />}
        {i.type === "note" && (
          <>
            <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "100%", height: "100%", color: "#5c4300", pointerEvents: "none" }}>
              <Ic n="note" size={14} />
            </span>
            {isSel && (
              <div className="ep-notepop" onPointerDown={(e) => e.stopPropagation()}>
                <textarea data-focus={focusId === i.id ? "1" : undefined} rows={3} value={i.text} placeholder="Type your comment"
                  onChange={(e) => patch(i.id, { text: e.target.value })} />
              </div>
            )}
          </>
        )}
        {isSel && i.type !== "replace" && i.type !== "note" && (
          <>
            {txt && (
              <div title="Move" onPointerDown={(e) => startMove(e, i)} {...drag3}
                style={{ ...hbtn, top: -26, left: 0, cursor: "move" }}>✥</div>
            )}
            <div title="Resize" onPointerDown={(e) => startResize(e, i, v)} {...drag3}
              style={{ position: "absolute", right: -8, bottom: -8, width: 14, height: 14, background: "#fff",
                border: "2px solid #4f46e5", borderRadius: 3, cursor: "nwse-resize", touchAction: "none" }} />
          </>
        )}
      </div>
    );
  };

  const renderSvgItem = (i0, v) => {
    const i = toPolyline(i0, v);
    const isSel = selected === i.id;
    const hit = { pointerEvents: tool === "select" && i.id !== "draft" ? "stroke" : "none", cursor: "pointer" };
    const onDown = (e) => { e.stopPropagation(); choose(i); };
    if (i.type === "line") {
      const g = { x1: i.x1 * v.w, y1: i.y1 * v.h, x2: i.x2 * v.w, y2: i.y2 * v.h };
      return (
        <g key={i.id} opacity={i.op ?? 1}>
          {isSel && <line {...g} stroke="#4f46e5" strokeWidth={i.sw + 5} opacity=".35" strokeLinecap="round" />}
          <line {...g} stroke={i.color} strokeWidth={i.sw} strokeLinecap="round" />
          <line {...g} stroke="transparent" strokeWidth={Math.max(i.sw, 12)} style={hit} onPointerDown={onDown} />
        </g>
      );
    }
    const points = i.pts.map((p) => `${p[0] * v.w},${p[1] * v.h}`).join(" ");
    return (
      <g key={i.id} opacity={i.op ?? 1}>
        {isSel && <polyline points={points} fill="none" stroke="#4f46e5" strokeWidth={i.sw + 5} opacity=".35" strokeLinecap="round" strokeLinejoin="round" />}
        <polyline points={points} fill="none" stroke={i.color} strokeWidth={i.sw} strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={points} fill="none" stroke="transparent" strokeWidth={Math.max(i.sw, 12)} style={hit} onPointerDown={onDown} />
      </g>
    );
  };

  // ---------- toolbar pieces ----------
  const toolBtn = (id, icon, title) => (
    <button key={id} type="button" className={"ep-b" + (tool === id ? " is-on" : "")} title={title} aria-label={title}
      aria-pressed={tool === id} onClick={() => selectTool(id)}><Ic n={icon} fill={icon === "cursor"} /></button>
  );
  const iconBtn = (icon, title, onClick, { on = false, disabled = false, boxed = false } = {}) => (
    <button type="button" className={"ep-b" + (on ? " is-on" : "") + (boxed ? " ep-boxed" : "")} title={title} aria-label={title}
      aria-pressed={on || undefined} disabled={disabled} onClick={onClick}><Ic n={icon} /></button>
  );
  const alignBtn = (a) => iconBtn(a, "Align " + a, () => changeStyle({ align: a }), { on: style.align === a });
  const selItem = items.find((i) => i.id === selected);
  const canFade = !!selItem && ["text", "replace", "image", "rect", "ellipse", "line", "draw", "highlight"].includes(selItem.type);
  const fadePct = Math.round((selItem?.op ?? (selItem?.type === "highlight" ? 0.35 : 1)) * 100);
  const split = (name, icon, title, onMain, content, on = false) => (
    <div className="ep-menu-wrap ep-split">
      <button type="button" className={"ep-b" + (on ? " is-on" : "")} title={title} aria-label={title} onClick={onMain}><Ic n={icon} /></button>
      <button type="button" className="ep-caret" aria-label={title + " options"} aria-expanded={menu === name}
        onClick={() => setMenu(menu === name ? "" : name)}><Ic n="chev" size={10} /></button>
      {menu === name && <div className="ep-menu" role="menu">{content}</div>}
    </div>
  );
  const menuBtn = (name, icon, title, content) => (
    <div className="ep-menu-wrap">
      <button type="button" className={"ep-b" + (menu === name ? " is-on" : "")} title={title} aria-label={title}
        aria-expanded={menu === name} onClick={() => setMenu(menu === name ? "" : name)}><Ic n={icon} /></button>
      {menu === name && <div className="ep-menu" role="menu">{content}</div>}
    </div>
  );
  const menuItem = (label, onClick, key) => (
    <button key={key || label} type="button" role="menuitem" className="ep-mi" onClick={onClick}><span>{label}</span></button>
  );

  return (
    <div className="ep-root" style={{ top }}>
      <div className="ep-bar">
        <div className="ep-group ep-g1">
          <div className="ep-grid2">
            {toolBtn("select", "cursor", "Select")}
            {toolBtn("hand", "hand", "Pan mode")}
            {toolBtn("highlight", "pencil", "Highlight text")}
            <div className="ep-menu-wrap">
              <button type="button" className={"ep-b" + (shapeActive ? " is-on" : "")} title="Shapes" aria-label="Shapes"
                aria-expanded={menu === "shapes"} onClick={() => setMenu(menu === "shapes" ? "" : "shapes")}>
                <Ic n="shapes" /><i className="ep-tri" />
              </button>
              {menu === "shapes" && (
                <div className="ep-menu ep-menu-big" role="menu">
                  {SHAPE_MENU.map(([id, label]) => (
                    <button key={id} type="button" role="menuitem" className="ep-mi" onClick={() => selectTool(id)}>
                      <Ic n={id} size={18} /><span>{label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="ep-group ep-g2">
          <div className="ep-grid2 ep-g2grid">
            <button type="button" className={"ep-big" + (tool === "edit" ? " is-on" : "")} onClick={() => selectTool("edit")}>
              <Ic n="edittext" /><span>Edit Text</span>
            </button>
            <button type="button" className="ep-big" onClick={() => imgInput.current.click()}>
              <Ic n="image" /><span>Images</span>
            </button>
            <label className="ep-swatch" title="Change colour">
              <input type="color" aria-label="Change colour" value={style.fc} onChange={(e) => changeStyle({ fc: e.target.value })} />
              <span style={{ background: style.fc }} />
            </label>
            <div className="ep-menu-wrap">
              <button type="button" className={"ep-b" + (menu === "paint" ? " is-on" : "")} title="Stroke Colour" aria-label="Stroke Colour"
                aria-expanded={menu === "paint"} onClick={() => setMenu(menu === "paint" ? "" : "paint")}>
                <Ic n="brush" />
              </button>
              {menu === "paint" && (
                <div className="ep-menu ep-menu-pad">
                  <label className="ep-f2">Stroke colour
                    <input className="ep-colorbig" type="color" value={style.stroke} onChange={(e) => changeStyle({ stroke: e.target.value })} />
                  </label>
                  <label className="ep-f2">Line thickness
                    <select className="ep-sel" value={style.sw} onChange={(e) => changeStyle({ sw: +e.target.value })}>
                      <option value={1}>Thin</option><option value={2}>Medium</option><option value={4}>Thick</option><option value={8}>Very thick</option>
                    </select>
                  </label>
                  <label className="ep-check"><input type="checkbox" checked={style.fill} onChange={(e) => changeStyle({ fill: e.target.checked })} /> Fill shapes with the colour</label>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="ep-group ep-gfont">
          <div className="ep-row">
            <select className="ep-sel ep-fam" aria-label="Font" value={style.fam} onChange={(e) => changeStyle({ fam: e.target.value })}>
              <option value="sans">Arial</option><option value="serif">Times New Roman</option><option value="mono">Courier New</option>
            </select>
            <div className="ep-menu-wrap ep-combo">
              <input className="ep-num" type="number" min="4" max="200" aria-label="Font size" value={style.size}
                onChange={(e) => changeStyle({ size: clamp(+e.target.value || 12, 4, 200) })} />
              <button type="button" className="ep-caret-in" aria-label="Font sizes" aria-expanded={menu === "size"}
                onClick={() => setMenu(menu === "size" ? "" : "size")}><Ic n="chev" size={16} /></button>
              {menu === "size" && (
                <div className="ep-menu ep-menu-narrow" role="menu">
                  {SIZES.map((n) => menuItem(String(n), () => { setMenu(""); changeStyle({ size: n }); }))}
                </div>
              )}
            </div>
            <span className="ep-glyph ep-serif" title="Horizontal scaling">H</span>
            <select className="ep-sel ep-small" aria-label="Horizontal scaling" title="Horizontal scaling" value={style.hs} onChange={(e) => changeStyle({ hs: +e.target.value })}>
              {HSS.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div className="ep-row ep-row2">
            <button type="button" className={"ep-b ep-gl ep-bold" + (style.bold ? " is-on" : "")} title="Bold" aria-pressed={style.bold}
              onClick={() => changeStyle({ bold: !style.bold })}>B</button>
            <button type="button" className={"ep-b ep-gl ep-ital" + (style.italic ? " is-on" : "")} title="Italic" aria-pressed={style.italic}
              onClick={() => changeStyle({ italic: !style.italic })}>I</button>
            <button type="button" className={"ep-b ep-gl ep-und" + (style.ul ? " is-on" : "")} title="Underline" aria-pressed={style.ul}
              onClick={() => changeStyle({ ul: !style.ul })}>U</button>
            <button type="button" className={"ep-b ep-gl ep-str" + (style.st ? " is-on" : "")} title="Strikethrough" aria-pressed={style.st}
              onClick={() => changeStyle({ st: !style.st })}>S</button>
            <label className="ep-b ep-acolor" title="Text colour">
              <span className="ep-a" style={{ borderBottomColor: style.tcolor }}>A</span><Ic n="chev" size={12} />
              <input type="color" aria-label="Text colour" value={style.tcolor} onChange={(e) => changeStyle({ tcolor: e.target.value })} />
            </label>
            {toolBtn("draw", "marker", "Draw")}
            {toolBtn("whiteout", "eraser", "Erase (whiteout)")}
            <span className="ep-glyph ep-va" title="Character spacing">VA</span>
            <select className="ep-sel ep-small" aria-label="Character spacing" title="Character spacing" value={style.ls} onChange={(e) => changeStyle({ ls: +e.target.value })}>
              {LSS.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div className="ep-label">Font</div>
        </div>

        <div className="ep-group ep-galign">
          <div className="ep-row">{alignBtn("left")}{alignBtn("center")}{alignBtn("right")}{alignBtn("justify")}</div>
          <div className="ep-row ep-row2">
            {split("num", "listnum", "Numbered list", () => toggleList("1.", true),
              NUM_STYLES.map(([m, label]) => menuItem(label, () => toggleList(m, true), m)))}
            {split("bul", "listbul", "Bulleted list", () => toggleList("•", false),
              BUL_STYLES.map(([m, label]) => menuItem(label, () => toggleList(m, false), m)))}
            {menuBtn("lh", "spacing", "Line spacing",
              LHS.map((n) => menuItem(`${n}${n === style.lh ? "  ✓" : ""}`, () => { setMenu(""); changeStyle({ lh: n }); }, String(n))))}
            {menuBtn("para", "parspace", "Paragraph spacing",
              [menuItem("Add space between paragraphs", () => paragraphSpace(true), "add"), menuItem("Remove space between paragraphs", () => paragraphSpace(false), "rem")])}
          </div>
          <div className="ep-label">Alignment</div>
        </div>

        <div className="ep-group ep-g5">
          <div className="ep-grid3">
            {iconBtn("pennib", "Sign", () => setDialog("sign"))}
            {iconBtn("stamp", "Add watermark", () => setDialog("wm"), { on: !!wm })}
            {toolBtn("note", "note", "Add comment")}
            {toolBtn("redact", "redact", "Redact (remove for good)")}
            {toolBtn("crop", "crop", "Crop page")}
            {iconBtn("grid", showPanel ? "Hide pages" : "Show pages", () => setShowPanel((v) => !v))}
            <div className="ep-menu-wrap">
              <button type="button" className={"ep-b" + (menu === "fade" ? " is-on" : "")} title="Change Opacity" aria-label="Change Opacity"
                aria-expanded={menu === "fade"} onClick={() => setMenu(menu === "fade" ? "" : "fade")}><Ic n="checker" /></button>
              {menu === "fade" && (
                <div className="ep-menu ep-menu-pad">
                  {canFade ? (
                    <label className="ep-f2">Opacity: {fadePct}%
                      <input type="range" min="5" max="100" step="5" value={fadePct} onChange={(e) => changeOpacity(+e.target.value)} />
                    </label>
                  ) : (
                    <span className="ep-f2">Select a text box, picture, shape or drawing first, then change its opacity.</span>
                  )}
                </div>
              )}
            </div>
            <select className="ep-sel ep-zoom ep-span2" aria-label="Zoom" value={zoom} onChange={(e) => setZoom(+e.target.value)}>
              {ZOOMS.map((z) => <option key={z} value={z}>{z}%</option>)}
            </select>
          </div>
        </div>

        <div className="ep-spacer" />

        <div className="ep-right">
          <div className="ep-row ep-end">
            <button type="button" className="ep-share" onClick={share} disabled={!!busy}>Share</button>
            <button type="button" className="ep-download" onClick={save} disabled={!!busy}>{busy ? busy : "Download"}</button>
          </div>
          <div className="ep-row ep-end">
            {iconBtn("zoomin", "Zoom in", () => setZoom(ZOOMS[Math.min(ZOOMS.length - 1, ZOOMS.indexOf(zoom) + 1)]), { boxed: true })}
            {iconBtn("zoomout", "Zoom out", () => setZoom(ZOOMS[Math.max(0, ZOOMS.indexOf(zoom) - 1)]), { boxed: true })}
            {iconBtn("undo", "Undo (Ctrl+Z)", undo, { boxed: true, disabled: !past.length })}
            {iconBtn("redo", "Redo (Ctrl+Y)", redo, { boxed: true, disabled: !future.length })}
            <div className="ep-menu-wrap">
              <button type="button" className={"ep-b ep-boxed ep-round" + (menu === "search" ? " is-on" : "")} title="Search text" aria-label="Search text"
                aria-expanded={menu === "search"} onClick={() => setMenu(menu === "search" ? "" : "search")}><Ic n="search" /></button>
              {menu === "search" && (
                <div className="ep-menu ep-search" role="search">
                  <input className="ep-text" autoFocus placeholder="Search in this PDF" value={q}
                    onChange={(e) => { setQ(e.target.value); setHitIdx(0); }}
                    onKeyDown={(e) => { if (e.key === "Enter") gotoHit(hitIdx + (e.shiftKey ? -1 : 1)); }} />
                  <div className="ep-search-row">
                    <span>{q.trim().length < 2 ? "Type 2 letters or more" : hits.length ? `${hitIdx + 1} of ${hits.length}` : "No matches"}</span>
                    <span style={{ flex: 1 }} />
                    <button type="button" className="ep-b" aria-label="Previous match" disabled={!hits.length} onClick={() => gotoHit(hitIdx - 1)}><Ic n="pgleft" size={18} /></button>
                    <button type="button" className="ep-b" aria-label="Next match" disabled={!hits.length} onClick={() => gotoHit(hitIdx + 1)}><Ic n="pgright" size={18} /></button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="ep-hint">
        <span>{placing ? PLACE_HINT[placing] : HINTS[tool]}</span>
        <span className="ep-hint-right">
          {wm && (
            <span className="ep-wmtag">Watermark “{wm.text}” goes on every page
              <button type="button" className="ep-link2" onClick={() => setDialog("wm")}>Edit</button>
            </span>
          )}
          {selected && <button type="button" className="ep-link2" onClick={() => remove(selected)}>Delete selected</button>}
          <button type="button" className="ep-link2" onClick={closeFile}>Close file</button>
        </span>
      </div>

      <div className="ep-body">
        {mode === "sign" && signMode !== "others" && (
          <aside className="ep-side" aria-label="Signing fields">
            <button type="button" className="ep-me" onClick={() => setDialog("details")} title="Change your details">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="12" cy="12" r="10.5" /><circle cx="12" cy="9.5" r="3.6" /><path d="M5 19c1.6-3 4-4.2 7-4.2s5.4 1.2 7 4.2" /></svg>
              <span><b>{me.name ? `${me.name} (You)` : "Add your name"}</b><small>{me.email || "Click to add your details"}</small></span>
            </button>
            {[["signature", "Signature", true], ["initials", "Initials", true], ["name", "Name", false], ["date", "Date", false]].map(([id, label, editable]) => (
              <div key={id} className={"ep-field" + (placing === id ? " is-on" : "")}>
                <button type="button" className="ep-field-main" aria-pressed={placing === id} onClick={() => startField(id)}>
                  <span className="ep-fi">{FIELD_ICON[id]}</span><span className="ep-fl">{label}</span>
                </button>
                {editable && (
                  <button type="button" className="ep-field-edit" aria-label={`Change your ${label.toLowerCase()}`} title={`Change your ${label.toLowerCase()}`}
                    onClick={() => setDialog(id === "signature" ? "sig-new" : "ini-new")}><Ic n="marker" size={24} /></button>
                )}
              </div>
            ))}
            <button type="button" className="ep-finish" onClick={finishSign} disabled={!!busy}>{busy || "Finish Sign"}</button>
          </aside>
        )}
        <div className={"ep-scroll" + (tool === "hand" ? " is-hand" : "")} ref={scroller} onScroll={onScroll}
          onPointerDown={panDown} onPointerMove={panMove} onPointerUp={panUp}>
          <div className="ep-pages">
            {pages.map((pg, pi) => {
              const v = view(pg);
              const here = [...items.filter((i) => i.page === pg.id), ...(draft && draft.page === pg.id ? [draft] : [])];
              const crop = here.find((i) => i.type === "crop");
              return (
                <div key={pg.id} ref={(el) => (pageEls.current[pi] = el)} style={{ width: (PAGE_BASE * zoom) / 100 }}>
                  <div className="ep-pageno">Page {pi + 1} of {pages.length}</div>
                  <div data-page="1"
                    onPointerDown={(e) => onPageDown(e, pg)} onPointerMove={onPageMove} onPointerUp={onPageUp}
                    style={{ position: "relative", containerType: "inline-size", aspectRatio: `${v.w} / ${v.h}`,
                      boxShadow: "0 1px 6px rgba(0,0,0,.3)", background: "#fff", userSelect: "none", overflow: "visible",
                      cursor: placing || drawingTool ? "crosshair" : tool === "edit" ? "text" : tool === "hand" ? "grab" : "default", touchAction: drawingTool || placing ? "none" : "auto" }}>
                    {pg.img && <img src={`data:image/jpeg;base64,${pg.img}`} alt={`Page ${pi + 1}`} draggable={false} style={imgStyle(pg)} />}
                    <svg viewBox={`0 0 ${v.w} ${v.h}`} preserveAspectRatio="none"
                      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}>
                      {here.filter((i) => SVG_TYPES.includes(i.type)).map((i) => renderSvgItem(i, v))}
                    </svg>
                    {here.filter((i) => BOX_TYPES.includes(i.type) || i.type === "crop").map((i) => renderBox(i, v))}
                    {crop && (
                      <div className="ep-croplayer" aria-hidden="true">
                        <div style={{ position: "absolute", left: `${crop.x * 100}%`, top: `${crop.y * 100}%`, width: `${crop.w * 100}%`,
                          height: `${crop.h * 100}%`, boxShadow: "0 0 0 9999px rgba(0,0,0,.45)" }} />
                      </div>
                    )}
                    {wm && (
                      <div className="ep-wm" aria-hidden="true"
                        style={{ fontSize: `${(wm.size / v.w) * 100}cqw`, opacity: wm.opacity / 100, color: wm.color,
                          transform: `translate(-50%, -50%) rotate(${-wm.angle}deg)` }}>{wm.text}</div>
                    )}
                    {hits.filter((h) => h.page === pg.id).map((h) => {
                      const ln = pg.lines[h.li];
                      return (
                        <div key={h.li} className={"ep-hit" + (h === activeHit ? " is-on" : "")} aria-hidden="true"
                          style={{ left: `${ln.x * 100}%`, top: `${ln.y * 100}%`, width: `${ln.w * 100}%`, height: `${ln.h * 100}%` }} />
                      );
                    })}
                    {tool === "edit" && pg.rot === 0 && pg.src !== null && pg.lines.map((ln, li) => {
                      const key = `${pg.id}-${li}`;
                      if (items.some((i) => i.lineKey === key)) return null;
                      return (
                        <div key={key} className="ep-line" title="Click to edit this line"
                          onPointerDown={(e) => { e.stopPropagation(); editLine(pg, ln, key); }}
                          style={{ left: `${ln.x * 100}%`, top: `${ln.y * 100}%`, width: `${ln.w * 100}%`, height: `${ln.h * 100}%` }} />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {showPanel && (
          <aside className="ep-panel" aria-label="Pages">
            <div className="ep-panel-head">
              <button type="button" className="ep-b" aria-label="Close pages" title="Close" onClick={() => setShowPanel(false)}><Ic n="close" size={18} /></button>
              <h2>Pages</h2>
            </div>
            <div className="ep-pager">
              <button type="button" className="ep-b" aria-label="Previous page" disabled={current === 0} onClick={() => jump(current - 1)}><Ic n="pgleft" size={18} /></button>
              <span>{current + 1}/{pages.length}</span>
              <button type="button" className="ep-b" aria-label="Next page" disabled={current >= pages.length - 1} onClick={() => jump(current + 1)}><Ic n="pgright" size={18} /></button>
            </div>
            <div className="ep-thumbs">
              {pages.map((pg, pi) => {
                const v = view(pg);
                return (
                  <div key={pg.id} className="ep-thumbrow">
                    <div className="ep-thumbline">
                      <button type="button" className={"ep-thumb" + (pi === current ? " is-on" : "")} onClick={() => jump(pi)} aria-label={`Go to page ${pi + 1}`}>
                        <span className="ep-thumbimg" style={{ aspectRatio: `${v.w} / ${v.h}` }}>
                          {pg.img && <img src={`data:image/jpeg;base64,${pg.img}`} alt="" draggable={false} style={imgStyle(pg)} />}
                        </span>
                        <span>{pi + 1}</span>
                      </button>
                      <div className="ep-pgact">
                        <button type="button" className="ep-b" title="Copy this page" aria-label={`Copy page ${pi + 1}`} onClick={() => dupPage(pg.id)}><Ic n="copy" size={18} /></button>
                        <button type="button" className="ep-b" title="Rotate left" aria-label={`Rotate page ${pi + 1} left`} onClick={() => rotatePage(pg.id, -90)}><Ic n="rotl" size={18} /></button>
                        <button type="button" className="ep-b" title="Rotate right" aria-label={`Rotate page ${pi + 1} right`} onClick={() => rotatePage(pg.id, 90)}><Ic n="rotr" size={18} /></button>
                        <button type="button" className="ep-b" title="Delete this page" aria-label={`Delete page ${pi + 1}`} onClick={() => deletePage(pg.id)}><Ic n="trash" size={18} /></button>
                      </div>
                    </div>
                    <button type="button" className="ep-add" title="Add a blank page here" aria-label={`Add a blank page after page ${pi + 1}`} onClick={() => addBlank(pi)}><Ic n="plus" size={18} /></button>
                  </div>
                );
              })}
            </div>
          </aside>
        )}
      </div>

      <input ref={imgInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp" hidden
        onChange={(e) => { pickImage(e.target.files[0]); e.target.value = ""; }} />

      {dialog === "sign" && <SignDialog onClose={() => setDialog("")} onDone={(png) => { setDialog(""); addImageItem(png.blob, png.ar, 0.25); }} />}
      {dialog === "sig-new" && <SignDialog title="Add your signature" onClose={() => setDialog("")} onDone={(png) => saveField("signature", png)} />}
      {dialog === "ini-new" && <SignDialog title="Add your initials" placeholder="Type your initials" onClose={() => setDialog("")} onDone={(png) => saveField("initials", png)} />}
      {dialog === "details" && <DetailsDialog initial={me} onClose={() => { setDialog(""); setAfterDetails(false); }} onSave={saveDetails} />}
      {mode === "sign" && signMode !== "you" && (
        <div className="ep-modal-back ep-choose-back">
          <div className="ep-choose" role="dialog" aria-label="Choose one">
            <h2>Choose One</h2>
            {signMode === "others" ? (
              <>
                <p className="ep-choose-note">Asking other people to sign needs accounts and email sending. That is not ready yet. You can still sign this PDF yourself.</p>
                <div className="ep-choose-row">
                  <button type="button" onClick={() => setSignMode(null)}>Back</button>
                  <button type="button" onClick={() => setSignMode("you")}>Sign it myself</button>
                </div>
              </>
            ) : (
              <>
                <div className="ep-choose-row">
                  <button type="button" onClick={() => setSignMode("you")}>Only You<small>Sign the PDF yourself</small></button>
                  <button type="button" onClick={() => setSignMode("others")}>Only Others<small>Ask other people to sign</small></button>
                </div>
                <button type="button" className="ep-link2" onClick={closeFile}>Choose another file</button>
              </>
            )}
          </div>
        </div>
      )}
      {dialog === "wm" && (
        <WatermarkDialog initial={wm} onClose={() => setDialog("")}
          onSave={(w) => { push(); setWm(w); setDialog(""); }}
          onRemove={() => { push(); setWm(null); setDialog(""); }} />
      )}

      {(error || toast) && (
        <div className={"ep-toast" + (error ? " is-error" : "")} role="status">
          {error || toast}
          {error && <button type="button" className="ep-link" onClick={() => setError("")}>OK</button>}
        </div>
      )}
    </div>
  );
}
