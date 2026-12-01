import re
from pydantic import BaseModel, ConfigDict, Field, field_validator


EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
COMMON_PASSWORDS = {
    "password", "1234567890", "password123", "qwertyuiop", "admin12345",
    "letmein123", "iloveyou12", "welcome123", "monkey1234", "dragon1234",
    "master1234", "trustno123", "sunshine12", "princess12", "football12"
}


class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(..., min_length=1, max_length=80)
    email: str = Field(..., min_length=3, max_length=254)
    phone: str | None = Field(default=None, min_length=8, max_length=24)
    password: str = Field(..., min_length=10, max_length=128)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise ValueError("Name cannot be empty or only spaces.")
        # Strip or reject control characters
        if any(ord(c) < 32 for c in trimmed):
            raise ValueError("Name cannot contain control characters.")
        return trimmed

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        lowered = value.strip().lower()
        if not EMAIL_REGEX.match(lowered):
            raise ValueError("Invalid email format.")
        return lowered

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        if value.lower() in COMMON_PASSWORDS:
            raise ValueError("This password is too common and easily guessed.")
        return value


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: str = Field(..., min_length=3, max_length=254)
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()


class ChangePasswordRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=10, max_length=128)

    @field_validator("new_password")
    @classmethod
    def validate_new_password(cls, value: str) -> str:
        if value.lower() in COMMON_PASSWORDS:
            raise ValueError("This password is too common and easily guessed.")
        return value


class DeleteAccountRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    password: str = Field(..., min_length=1, max_length=128)
    confirm: str = Field(...)

    @field_validator("confirm")
    @classmethod
    def validate_confirm(cls, value: str) -> str:
        if value != "DELETE":
            raise ValueError("Please type DELETE to confirm account deletion.")
        return value


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    role: str
    has_profile: bool = False


class AuthResponse(BaseModel):
    user: UserResponse
    has_profile: bool


class MessageResponse(BaseModel):
    message: str

