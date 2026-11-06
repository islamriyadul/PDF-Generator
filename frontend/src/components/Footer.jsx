import "../styles/home.css";
import { COPY } from "../data/tools";

const COLUMNS = ["Products", "Legal", "Resources", "Support"];

export default function Footer() {
  return (
    <footer className="bp-footer">
      <div className="bp-footer-cols">
        {COLUMNS.map((c) => <div key={c} className="bp-footer-col">{c}</div>)}
      </div>
      <p className="bp-footer-copy">© {new Date().getFullYear()} {COPY.brand}</p>
    </footer>
  );
}
