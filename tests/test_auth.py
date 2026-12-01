import pytest
from fastapi.testclient import TestClient

from backend.main import app

client = TestClient(app)
CSRF_HEADERS = {"X-Requested-With": "fitwise"}


def test_register_success():
    payload = {
        "name": "Aarav Sharma",
        "email": "aarav@example.com",
        "password": "SecurePassword123!",
    }
    response = client.post("/api/auth/register", json=payload, headers=CSRF_HEADERS)
    assert response.status_code == 201
    assert response.json() == {"message": "Account created"}
    assert "fitwise_session" in response.cookies


def test_register_requires_csrf_header():
    payload = {
        "name": "No CSRF",
        "email": "nocsrf@example.com",
        "password": "SecurePassword123!",
    }
    response = client.post("/api/auth/register", json=payload)
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "forbidden"


def test_register_duplicate_email_fails_generic():
    payload = {
        "name": "User One",
        "email": "duplicate@example.com",
        "password": "SecurePassword123!",
    }
    first = client.post("/api/auth/register", json=payload, headers=CSRF_HEADERS)
    assert first.status_code == 201

    second = client.post("/api/auth/register", json=payload, headers=CSRF_HEADERS)
    assert second.status_code == 400
    assert second.json()["error"]["code"] == "bad_request"
    assert "could not be completed" in second.json()["error"]["message"]


def test_register_validates_password_length_and_common():
    short = {
        "name": "Short Pass",
        "email": "short@example.com",
        "password": "short",
    }
    res_short = client.post("/api/auth/register", json=short, headers=CSRF_HEADERS)
    assert res_short.status_code == 422

    common = {
        "name": "Common Pass",
        "email": "common@example.com",
        "password": "password123",
    }
    res_common = client.post("/api/auth/register", json=common, headers=CSRF_HEADERS)
    assert res_common.status_code == 422


def test_login_and_logout_flow():
    reg_payload = {
        "name": "Login User",
        "email": "login@example.com",
        "password": "ComplexPassword456!",
    }
    client.post("/api/auth/register", json=reg_payload, headers=CSRF_HEADERS)

    # Login with valid credentials
    login_payload = {
        "email": "login@example.com",
        "password": "ComplexPassword456!",
    }
    login_res = client.post("/api/auth/login", json=login_payload, headers=CSRF_HEADERS)
    assert login_res.status_code == 200
    data = login_res.json()
    assert data["user"]["email"] == "login@example.com"
    assert data["user"]["name"] == "Login User"
    assert data["has_profile"] is False
    assert "fitwise_session" in login_res.cookies

    # Verify session with /me
    me_res = client.get("/api/auth/me", cookies=login_res.cookies)
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "login@example.com"

    # Logout
    logout_res = client.post(
        "/api/auth/logout",
        cookies=login_res.cookies,
        headers=CSRF_HEADERS,
    )
    assert logout_res.status_code == 200
    assert logout_res.json() == {"message": "Logged out"}

    # Next /me call should fail with 401
    unauth_res = client.get("/api/auth/me", cookies=login_res.cookies)
    assert unauth_res.status_code == 401
    assert unauth_res.json()["error"]["code"] == "unauthorized"


def test_login_wrong_credentials_generic_error():
    # Email doesn't exist
    res1 = client.post(
        "/api/auth/login",
        json={"email": "nobody@example.com", "password": "RandomPassword123!"},
        headers=CSRF_HEADERS,
    )
    assert res1.status_code == 401
    assert res1.json()["error"]["message"] == "Email or password is incorrect"

    # Email exists, wrong password
    client.post(
        "/api/auth/register",
        json={"name": "Exist", "email": "exist@example.com", "password": "PasswordCorrect1!"},
        headers=CSRF_HEADERS,
    )
    res2 = client.post(
        "/api/auth/login",
        json={"email": "exist@example.com", "password": "WrongPassword1!"},
        headers=CSRF_HEADERS,
    )
    assert res2.status_code == 401
    assert res2.json()["error"]["message"] == "Email or password is incorrect"


def test_change_password():
    client.post(
        "/api/auth/register",
        json={"name": "Change Pass", "email": "change@example.com", "password": "InitialPassword1!"},
        headers=CSRF_HEADERS,
    )
    login_res = client.post(
        "/api/auth/login",
        json={"email": "change@example.com", "password": "InitialPassword1!"},
        headers=CSRF_HEADERS,
    )
    cookies = login_res.cookies

    # Wrong current password fails
    bad_change = client.post(
        "/api/auth/change-password",
        json={"current_password": "WrongInitial1!", "new_password": "NewSecurePassword2!"},
        cookies=cookies,
        headers=CSRF_HEADERS,
    )
    assert bad_change.status_code == 401

    # Valid change password
    good_change = client.post(
        "/api/auth/change-password",
        json={"current_password": "InitialPassword1!", "new_password": "NewSecurePassword2!"},
        cookies=cookies,
        headers=CSRF_HEADERS,
    )
    assert good_change.status_code == 200
    assert good_change.json() == {"message": "Password changed successfully"}

    # Old password no longer works
    old_login = client.post(
        "/api/auth/login",
        json={"email": "change@example.com", "password": "InitialPassword1!"},
        headers=CSRF_HEADERS,
    )
    assert old_login.status_code == 401

    # New password works
    new_login = client.post(
        "/api/auth/login",
        json={"email": "change@example.com", "password": "NewSecurePassword2!"},
        headers=CSRF_HEADERS,
    )
    assert new_login.status_code == 200


def test_delete_account_cascades_and_logs():
    client.post(
        "/api/auth/register",
        json={"name": "Delete Me", "email": "delete@example.com", "password": "DeletePassword1!"},
        headers=CSRF_HEADERS,
    )
    login_res = client.post(
        "/api/auth/login",
        json={"email": "delete@example.com", "password": "DeletePassword1!"},
        headers=CSRF_HEADERS,
    )
    cookies = login_res.cookies

    # Missing DELETE confirmation fails
    bad_confirm = client.request(
        "DELETE",
        "/api/account",
        json={"password": "DeletePassword1!", "confirm": "NO"},
        cookies=cookies,
        headers=CSRF_HEADERS,
    )
    assert bad_confirm.status_code == 422

    # Wrong password fails
    wrong_pw = client.request(
        "DELETE",
        "/api/account",
        json={"password": "WrongPassword1!", "confirm": "DELETE"},
        cookies=cookies,
        headers=CSRF_HEADERS,
    )
    assert wrong_pw.status_code == 401

    # Successful deletion
    del_res = client.request(
        "DELETE",
        "/api/account",
        json={"password": "DeletePassword1!", "confirm": "DELETE"},
        cookies=cookies,
        headers=CSRF_HEADERS,
    )
    assert del_res.status_code == 200
    assert del_res.json() == {"message": "Account deleted"}

    # Subsequent /me fails
    assert client.get("/api/auth/me", cookies=cookies).status_code == 401

    # Login fails
    assert client.post(
        "/api/auth/login",
        json={"email": "delete@example.com", "password": "DeletePassword1!"},
        headers=CSRF_HEADERS,
    ).status_code == 401

