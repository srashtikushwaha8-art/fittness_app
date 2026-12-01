from backend.routes.auth import router as auth_router
from backend.routes.fitness import router as fitness_router
from backend.routes.nutrition import router as nutrition_router
from backend.routes.profile import router as profile_router

__all__ = ["auth_router", "profile_router", "nutrition_router", "fitness_router"]

