"""Add the e-Sign page: a new route /e-sign, the nav link, the menu link and the home card. Run once from the project root."""
import sys
from pathlib import Path

src = Path("frontend/src")
if not (src / "App.jsx").exists():
    sys.exit("Run this from the project root (the folder that contains 'frontend' and 'backend').")

def edit(name, pairs):
    p = src / name
    t = p.read_text(encoding="utf-8")
    if all(new in t for _, new in pairs):
        print("already done:", name)
        return
    for old, new in pairs:
        if t.count(old) != 1:
            sys.exit(f"STOP: could not find the place to change in {name}. Nothing was saved for this file. Send me this message.")
        t = t.replace(old, new)
    p.write_text(t, encoding="utf-8", newline="")
    print("edited:", name)

edit("App.jsx", [
    ('  { id: "edit-pdf", label: "Edit PDF",',
     '  { id: "e-sign", label: "e-Sign", desc: "Sign a PDF yourself", custom: "esign" },\n  { id: "edit-pdf", label: "Edit PDF",'),
    ('crop: <Cropper />, edit: <EditPdf />, fillform: <FormFiller />,',
     'crop: <Cropper />, edit: <EditPdf />, esign: <EditPdf mode="sign" />, fillform: <FormFiller />,'),
])
edit("data/tools.js", [
    ('{ title: "Request e-Signature", desc: "Send documents for secure electronic signatures and streamline approvals.", icon: "mail", color: SLATE, group',
     '{ title: "Request e-Signature", desc: "Send documents for secure electronic signatures and streamline approvals.", icon: "mail", color: SLATE, to: "e-sign", group'),
])
edit("data/menus.js", [
    ('const ESIGN = [I("Request e-Signature")];', 'const ESIGN = [I("Request e-Signature", "e-sign")];'),
])
edit("components/Navbar.jsx", [
    ('<Link className="bp-nav-link" to="/sign-pdf">e-Sign</Link>', '<Link className="bp-nav-link" to="/e-sign">e-Sign</Link>'),
])
print("Done.")
