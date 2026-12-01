import datetime
from decimal import Decimal
from typing import Any
from sqlalchemy.orm import Session

from database.models.profile import Profile


def get_profile_by_user_id(db: Session, user_id: int) -> Profile | None:
    return db.query(Profile).filter(Profile.user_id == user_id).first()


def upsert_profile(db: Session, user_id: int, data: dict[str, Any]) -> Profile:
    profile = get_profile_by_user_id(db, user_id)
    now = datetime.datetime.now(datetime.timezone.utc)

    if profile is None:
        profile = Profile(
            user_id=user_id,
            date_of_birth=data["date_of_birth"],
            sex=data["sex"],
            height_cm=Decimal(str(data["height_cm"])),
            weight_kg=Decimal(str(data["weight_kg"])),
            activity=data["activity"],
            goal=data["goal"],
            diet=data["diet"],
            restrictions=data.get("restrictions"),
            experience=data.get("experience"),
            updated_at=now,
        )
        db.add(profile)
    else:
        profile.date_of_birth = data["date_of_birth"]
        profile.sex = data["sex"]
        profile.height_cm = Decimal(str(data["height_cm"]))
        profile.weight_kg = Decimal(str(data["weight_kg"]))
        profile.activity = data["activity"]
        profile.goal = data["goal"]
        profile.diet = data["diet"]
        profile.restrictions = data.get("restrictions")
        profile.experience = data.get("experience")
        profile.updated_at = now

    db.commit()
    db.refresh(profile)
    return profile

