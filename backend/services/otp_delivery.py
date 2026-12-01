import base64
import os
import smtplib
import urllib.parse
import urllib.request
from email.message import EmailMessage
from typing import Optional, Tuple


def mask_phone(phone: str) -> str:
    clean = phone.strip()
    if len(clean) <= 4:
        return "••••"
    prefix = clean[:3] if clean.startswith("+") else ""
    tail = clean[-4:]
    return f"{prefix} ••••• {tail}".strip()


def mask_email(email: str) -> str:
    if "@" not in email:
        return "•••"
    local, domain = email.split("@", 1)
    visible = local[:2] if len(local) >= 2 else local[:1]
    return f"{visible}***@{domain}"


def send_sms_otp(phone: str, code: str) -> Tuple[bool, Optional[str]]:
    """Send OTP via Twilio REST API. Returns (success, error_reason)."""
    sid = os.getenv("TWILIO_ACCOUNT_SID", "").strip()
    token = os.getenv("TWILIO_AUTH_TOKEN", "").strip()
    from_num = os.getenv("TWILIO_FROM_NUMBER", "").strip()

    if not (sid and token and from_num):
        return False, "SMS credentials (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER) are not configured."

    url = f"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json"
    body = urllib.parse.urlencode(
        {
            "To": phone,
            "From": from_num,
            "Body": f"Your FitWise verification OTP is {code}. Valid for 5 minutes. Do not share it.",
        }
    ).encode("utf-8")

    auth = base64.b64encode(f"{sid}:{token}".encode("utf-8")).decode("ascii")
    req = urllib.request.Request(
        url,
        data=body,
        headers={
            "Authorization": f"Basic {auth}",
            "Content-Type": "application/x-www-form-urlencoded",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            if 200 <= resp.status < 300:
                return True, None
            return False, f"SMS gateway returned HTTP {resp.status}"
    except Exception as exc:
        return False, f"SMS delivery failed: {exc}"


def send_email_otp(email: str, code: str) -> Tuple[bool, Optional[str]]:
    """Send OTP via SMTP TLS. Returns (success, error_reason)."""
    host = os.getenv("SMTP_HOST", "").strip()
    port_str = os.getenv("SMTP_PORT", "587").strip()
    user = os.getenv("SMTP_USER", "").strip()
    password = os.getenv("SMTP_PASSWORD", "").strip()
    from_email = os.getenv("SMTP_FROM_EMAIL", user).strip()

    if not (host and user and password and from_email):
        return False, "Email credentials (SMTP_HOST, SMTP_USER, SMTP_PASSWORD) are not configured."

    msg = EmailMessage()
    msg["Subject"] = "FitWise Verification Code"
    msg["From"] = from_email
    msg["To"] = email
    msg.set_content(
        f"Your FitWise verification OTP is: {code}\n\n"
        "This code expires in 5 minutes. If you did not request this, please ignore this email."
    )

    try:
        port = int(port_str)
        with smtplib.SMTP(host, port, timeout=10) as server:
            server.ehlo()
            server.starttls()
            server.login(user, password)
            server.send_message(msg)
        return True, None
    except Exception as exc:
        return False, f"Email delivery failed: {exc}"
