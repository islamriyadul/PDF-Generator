"""Website part of accounts: the /login and /signup pages, the header menu and the e-Sign connection.
Run once from the project root. First add the files: frontend/src/auth/AuthContext.jsx, frontend/src/auth/useAuth.js, frontend/src/pages/AuthPage.jsx,
frontend/src/styles/auth.css and frontend/src/components/AccountMenu.jsx"""
import sys
from pathlib import Path

src = Path("frontend/src")
for need in ["auth/AuthContext.jsx", "auth/useAuth.js", "pages/AuthPage.jsx", "styles/auth.css", "components/AccountMenu.jsx"]:
    if not (src / need).exists():
        sys.exit(f"First add the file frontend/src/{need}, then run this script again.")

def edit(name, pairs):
    p = src / name
    if not p.exists():
        sys.exit(f"STOP: {name} not found. Run this from the project root. Nothing was changed.")
    t = p.read_text(encoding="utf-8")
    if all(new in t for _, new in pairs if new):
        print("already done:", name); return
    for old, new in pairs:
        if new and new in t:
            continue
        if t.count(old) != 1:
            sys.exit(f"STOP: could not find the place to change in {name}. Nothing was saved for this file. Send me this message.")
        t = t.replace(old, new)
    p.write_text(t, encoding="utf-8", newline="")
    print("edited:", name)

edit("App.jsx", [
    ('import Footer from "./components/Footer";\n', 'import Footer from "./components/Footer";\nimport { AuthProvider } from "./auth/AuthContext";\nimport AuthPage from "./pages/AuthPage";\n'),
    ('''  const { pathname } = useLocation();
  return (
    <div style={{ fontFamily: "sans-serif" }}>
      <Navbar />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/:toolId" element={<ToolPage />} />
      </Routes>
      {pathname === "/" && <Footer />}
    </div>
  );''', '''  const { pathname } = useLocation();
  const bare = pathname === "/login" || pathname === "/signup";   // these two pages have no header
  return (
    <AuthProvider>
      <div style={{ fontFamily: "sans-serif" }}>
        {!bare && <Navbar />}
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/signup" element={<AuthPage mode="signup" />} />
          <Route path="/:toolId" element={<ToolPage />} />
        </Routes>
        {pathname === "/" && <Footer />}
      </div>
    </AuthProvider>
  );'''),
])

edit("components/Navbar.jsx", [
    ('import ToolIcon from "./ToolIcon";\n', 'import ToolIcon from "./ToolIcon";\nimport AccountMenu from "./AccountMenu";\n'),
    ('  const [notice, setNotice] = useState("");\n', ''),
    ('''  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 2600);
    return () => clearTimeout(t);
  }, [notice]);

''', ''),
    ('''          <div className="bp-account">
            <button type="button" className="bp-login" onClick={() => setNotice("Accounts are coming soon.")}>Login</button>
            <button type="button" className="bp-signup" onClick={() => setNotice("Accounts are coming soon.")}>Sign up</button>
          </div>
''', '          <AccountMenu />\n'),
    ('      {notice && <div className="bp-toast" role="status">{notice}</div>}\n', ''),
])

edit("EditPdf.jsx", [
    ('import SignatureDialog from "./components/SignatureDialog";\n', 'import SignatureDialog from "./components/SignatureDialog";\nimport { useAuth } from "./auth/useAuth";\n'),
    ('  const [me, setMe] = useState(() => {', '  const [meLocal, setMe] = useState(() => {'),
    ('  const [afterDetails, setAfterDetails] = useState(false);\n', '''  const [afterDetails, setAfterDetails] = useState(false);
  const acct = useAuth()?.user;                                  // the logged-in account, if any
  const me = acct ? { name: acct.name, email: acct.email } : meLocal;
'''),
    ('onClick={() => setDialog("details")} title="Change your details"', 'onClick={() => { if (!acct) setDialog("details"); }} title={acct ? "Your account" : "Change your details"}'),
])
print("\nDone. Restart the frontend (Ctrl+C, then npm run dev -- --host) and test.")
