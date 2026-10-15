import json
import logging
import sys

from .config import LOG_LEVEL


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        data = getattr(record, "request_log", None)
        if data is None:
            data = {"message": record.getMessage()}
        return json.dumps(data, separators=(",", ":"), ensure_ascii=True)


logger = logging.getLogger("fitwise.requests")
logger.setLevel(getattr(logging, LOG_LEVEL.upper(), logging.INFO))
logger.propagate = False
if not logger.handlers:
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(JsonFormatter())
    logger.addHandler(handler)


def log_request(request_id: str, method: str, path: str, status: int, duration_ms: float) -> None:
    logger.info("request", extra={"request_log": {
        "request_id": request_id, "method": method, "path": path,
        "status": status, "duration": round(duration_ms, 3),
    }})
