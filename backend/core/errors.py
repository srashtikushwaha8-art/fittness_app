import secrets
from typing import Any

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException


MESSAGES = {
    400: ("bad_request", "Malformed request."),
    401: ("unauthorized", "Authentication is required."),
    403: ("forbidden", "You are not allowed to perform this action."),
    404: ("not_found", "The requested resource was not found."),
    409: ("conflict", "The request conflicts with the current state."),
    413: ("payload_too_large", "The request body is too large."),
    429: ("rate_limited", "Too many requests."),
    503: ("unavailable", "The service is temporarily unavailable."),
}


def error_response(status_code: int, *, message: str | None = None,
                   fields: list[dict[str, str]] | None = None,
                   reference: str | None = None, headers: dict[str, str] | None = None) -> JSONResponse:
    code, default_msg = MESSAGES.get(status_code, ("server_error", "An unexpected error occurred."))
    payload: dict[str, Any] = {"code": code, "message": message or default_msg}
    if fields is not None:
        payload["fields"] = fields
    if status_code == 500:
        payload["reference"] = reference or secrets.token_hex(4)
    return JSONResponse(status_code=status_code, content={"error": payload}, headers=headers)


async def http_exception_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    status = exc.status_code if exc.status_code in MESSAGES else 500
    msg = exc.detail if isinstance(exc.detail, str) and exc.detail else None
    return error_response(status, message=msg, headers=exc.headers)


async def validation_exception_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    fields = []
    for error in exc.errors():
        loc = error.get("loc", ())
        field = ".".join(str(part) for part in loc if part not in ("body", "query", "path", "header"))
        fields.append({"field": field or "request", "message": "Invalid value."})
    return JSONResponse(status_code=422, content={"error": {
        "code": "validation_error", "message": "Please check the highlighted fields.", "fields": fields,
    }})


async def unexpected_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    return error_response(500)
