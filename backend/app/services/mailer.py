"""Sends email with plain SMTP (Python standard library). Works with Gmail, Brevo, Resend, Zoho, any SMTP service."""
import logging
import smtplib
import ssl
from email.message import EmailMessage

from app.core.config import ENV, MAIL_FROM, SMTP_HOST, SMTP_PASSWORD, SMTP_PORT, SMTP_USER

log = logging.getLogger("uvicorn.error")


def send_mail(to: str, subject: str, text: str, html: str | None = None) -> None:
    if not SMTP_HOST:
        if ENV == "production":
            log.error("Email is not set up (SMTP_HOST is empty): could not send '%s' to %s", subject, to)
        else:  # testing on your own PC: show the email in the terminal
            log.warning("EMAIL NOT SET UP - showing the email here instead.\nTo: %s\nSubject: %s\n\n%s", to, subject, text)
        return
    msg = EmailMessage()
    msg["From"], msg["To"], msg["Subject"] = MAIL_FROM, to, subject
    msg.set_content(text)
    if html:
        msg.add_alternative(html, subtype="html")
    try:
        ctx = ssl.create_default_context()
        if SMTP_PORT == 465:
            server = smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT, timeout=15, context=ctx)
        else:
            server = smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=15)
            server.starttls(context=ctx)
        with server:
            if SMTP_USER:
                server.login(SMTP_USER, SMTP_PASSWORD)
            server.send_message(msg)
    except Exception:
        log.exception("Could not send email to %s", to)
