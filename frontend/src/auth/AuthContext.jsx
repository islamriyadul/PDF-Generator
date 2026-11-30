import { useEffect, useMemo, useState } from "react";
import { Ctx } from "./useAuth";

// Who is logged in. Every page can ask: const { user } = useAuth();
const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

async function call(path, body) {
  let res;
  try {
    res = await fetch(`${API}/auth${path}`, {
      method: body === undefined ? "GET" : "POST",
      credentials: "include",                         // sends and receives the login cookie
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("The server is not reachable. Please try again in a moment.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Something went wrong. Please try again.");
  return data;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);       // false until we know if someone is logged in
  const [googleId, setGoogleId] = useState(null);

  useEffect(() => {
    let alive = true;
    call("/me").then((d) => alive && setUser(d.user)).catch(() => {}).finally(() => alive && setReady(true));
    call("/config").then((d) => alive && setGoogleId(d.google_client_id || null)).catch(() => {});
    return () => { alive = false; };
  }, []);

  const value = useMemo(() => {
    const start = async (path, body) => { const d = await call(path, body); setUser(d.user); return d.user; };
    return {
      user, ready, googleId,
      login: (email, password) => start("/login", { email, password }),
      register: (name, email, password) => start("/register", { name, email, password }),
      googleLogin: (access_token) => start("/google", { access_token }),
      forgotPassword: (email) => call("/forgot-password", { email }),
      resetPassword: (token, new_password) => call("/reset-password", { token, new_password }),
      setPassword: (new_password, current_password) => start("/password", { new_password, current_password }),
      logout: async () => { try { await call("/logout", {}); } catch { /* the cookie ends by itself */ } setUser(null); },
    };
  }, [user, ready, googleId]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
