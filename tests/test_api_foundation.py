from fastapi.testclient import TestClient

from backend.main import app

client = TestClient(app)

SECURITY_HEADERS = {
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
    "referrer-policy": "same-origin",
    "permissions-policy": "camera=(self), microphone=(), geolocation=()",
}


def test_health_returns_ok():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_nav_module_is_served():
    response = client.get("/js/nav.js")
    assert response.status_code == 200
    assert "text/javascript" in response.headers["content-type"]
    assert 'textContent = "FitWise"' in response.text


def test_unknown_url_returns_error_envelope():
    response = client.get("/api/does-not-exist")
    assert response.status_code == 404
    error = response.json()["error"]
    assert error["code"] == "not_found"
    assert error["message"]
    assert "Traceback" not in response.text


def test_security_headers_are_present():
    response = client.get("/api/health")
    for name, value in SECURITY_HEADERS.items():
        assert response.headers[name] == value


def test_every_response_has_a_unique_request_id():
    first = client.get("/api/health").headers["x-request-id"]
    second = client.get("/api/health").headers["x-request-id"]
    assert first and second
    assert first != second
