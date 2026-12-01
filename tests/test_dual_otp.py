import time
from unittest.mock import patch

from backend.routes import otp as otp_routes


def _csrf_headers():
    return {"X-Requested-With": "fitwise"}


def test_dual_channel_otp_login_flow(client):
    email = f"dual_{int(time.time())}@fitwise.dev"
    phone = "+919876543210"

    # 1. Register with mobile number & email
    reg = client.post(
        "/api/auth/register",
        json={
            "name": "Dual User",
            "email": email,
            "phone": phone,
            "password": "StrongPassword123!",
        },
        headers=_csrf_headers(),
    )
    assert reg.status_code == 201

    sent_codes = {}

    def fake_sms(to_phone, code):
        sent_codes["sms"] = (to_phone, code)
        return True, None

    def fake_email(to_email, code):
        sent_codes["email"] = (to_email, code)
        return True, None

    # 2. Send OTP through both channels
    with patch.object(otp_routes, "send_sms_otp", side_effect=fake_sms), patch.object(
        otp_routes, "send_email_otp", side_effect=fake_email
    ):
        send_res = client.post(
            "/api/auth/otp/send",
            json={"mobile_number": phone, "purpose": "login"},
            headers=_csrf_headers(),
        )

    assert send_res.status_code == 200
    body = send_res.json()
    assert body["sms_sent"] is True
    assert body["email_sent"] is True
    assert "demo_otp" not in body
    assert body["masked_phone"].endswith("3210")
    assert body["masked_email"].startswith("du***@")
    assert sent_codes["sms"][1] == sent_codes["email"][1]
    otp_code = sent_codes["sms"][1]

    # 3. Resend cooldown enforced
    with patch.object(otp_routes, "send_sms_otp", side_effect=fake_sms), patch.object(
        otp_routes, "send_email_otp", side_effect=fake_email
    ):
        cooldown_res = client.post(
            "/api/auth/otp/send",
            json={"mobile_number": phone, "purpose": "login"},
            headers=_csrf_headers(),
        )
    assert cooldown_res.status_code == 429

    # 4. Incorrect OTP rejected
    bad_res = client.post(
        "/api/auth/otp/verify",
        json={"mobile_number": phone, "code": "0000", "purpose": "login"},
        headers=_csrf_headers(),
    )
    assert bad_res.status_code == 400

    # 5. Verify valid OTP -> logs in & sets session cookie
    ok_res = client.post(
        "/api/auth/otp/verify",
        json={"mobile_number": phone, "code": otp_code, "purpose": "login"},
        headers=_csrf_headers(),
    )
    assert ok_res.status_code == 200
    ok_data = ok_res.json()
    assert ok_data["verified"] is True
    assert ok_data["user"]["email"] == email

    # 6. Prevent OTP reuse
    reuse_res = client.post(
        "/api/auth/otp/verify",
        json={"mobile_number": phone, "code": otp_code, "purpose": "login"},
        headers=_csrf_headers(),
    )
    assert reuse_res.status_code == 400


def test_invalid_mobile_and_delivery_failure(client):
    # Invalid mobile number
    inv = client.post(
        "/api/auth/otp/send",
        json={"mobile_number": "12345", "purpose": "login"},
        headers=_csrf_headers(),
    )
    assert inv.status_code == 400

    # Register a user, then simulate missing SMS/Email credentials
    email = f"fail_{int(time.time())}@fitwise.dev"
    phone = "+919988776655"
    client.post(
        "/api/auth/register",
        json={
            "name": "Fail Test",
            "email": email,
            "phone": phone,
            "password": "StrongPassword123!",
        },
        headers=_csrf_headers(),
    )

    with patch.object(
        otp_routes, "send_sms_otp", return_value=(False, "SMS creds missing")
    ), patch.object(
        otp_routes, "send_email_otp", return_value=(False, "Email creds missing")
    ):
        fail_res = client.post(
            "/api/auth/otp/send",
            json={"mobile_number": phone, "purpose": "login"},
            headers=_csrf_headers(),
        )
    assert fail_res.status_code == 503
