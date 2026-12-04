import { useEffect, useState } from "react";
import { useAuth } from "../auth/useAuth";
import "../styles/recent.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

// "2 mins ago", "3 hours ago", "5 days ago"
function timeAgo(iso) {
  const sec = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (sec < 45) return "Just now";
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} min${min === 1 ? "" : "s"} ago`;
  const hours = Math.round(min / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Date(iso).toLocaleDateString();
}

const trash = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 7h16M9 7V4.5h6V7M6.5 7l.8 12.5h9.4L17.5 7M10 11v5M14 11v5" />
  </svg>
);

// "Recent activity": the last files the logged-in person processed. Only names are saved, never the files.
export default function RecentActivity() {
  const { user } = useAuth();
  const [items, setItems] = useState(null);   // null = still loading
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let alive = true;
    fetch(`${API}/auth/history`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => alive && (setItems(d.items), setError("")))
      .catch(() => alive && setError("We could not load your recent files."));
    return () => { alive = false; };
  }, [user]);

  if (!user) return null;   // guests do not see this section

  const remove = async (id) => {
    const before = items;
    setItems(items.filter((i) => i.id !== id));   // disappears at once
    try {
      const r = await fetch(`${API}/auth/history/${id}`, { method: "DELETE", credentials: "include" });
      if (!r.ok) throw new Error();
    } catch {
      setItems(before);
      setError("We could not delete that item. Please try again.");
    }
  };

  const clearAll = async () => {
    if (!window.confirm("Remove all items from your recent activity?")) return;
    const before = items;
    setItems([]);
    try {
      const r = await fetch(`${API}/auth/history`, { method: "DELETE", credentials: "include" });
      if (!r.ok) throw new Error();
    } catch {
      setItems(before);
      setError("We could not clear your history. Please try again.");
    }
  };

  return (
    <section className="bp-recent" aria-labelledby="recent-title">
      <div className="bp-recent-card">
        <div className="bp-recent-head">
          <h2 id="recent-title">Recent activity</h2>
          {items?.length > 0 && <button type="button" className="bp-recent-clear" onClick={clearAll}>Clear all</button>}
        </div>

        {error && <p className="bp-recent-msg bp-recent-msg--error" role="alert">{error}</p>}
        {items === null && !error && <p className="bp-recent-msg">Loading…</p>}
        {items?.length === 0 && <p className="bp-recent-msg">No files yet. When you use a tool, it will appear here. We keep only the file name, never the file.</p>}

        {items?.length > 0 && (
          <ul className="bp-recent-list">
            {items.map((i) => (
              <li key={i.id} className="bp-recent-row">
                <span className="bp-recent-name" title={i.file_name}>{i.file_name}</span>
                <span className="bp-recent-badge">{i.tool_used}</span>
                <span className="bp-recent-size">{i.file_size || ""}</span>
                <time className="bp-recent-time" dateTime={i.created_at} title={new Date(i.created_at).toLocaleString()}>{timeAgo(i.created_at)}</time>
                <button type="button" className="bp-recent-del" onClick={() => remove(i.id)} aria-label={`Remove ${i.file_name} from recent activity`}>{trash}</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
