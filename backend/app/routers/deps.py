"""Shared dependencies: DB session + bearer auth + role guards."""
from typing import Annotated

from fastapi import Depends, Header, HTTPException, Request
from sqlalchemy.orm import Session

from ..database import SESSIONS
from ..models import SellerProfile, User


def db(request: Request):
    return request.app.state.db.session()


def current_user(session: Session = Depends(db),
                 authorization: str = Header(default="", alias="Authorization")) -> User:
    if not authorization.startswith("Bearer "):
        raise HTTPException(401, "missing bearer token")
    user_id = SESSIONS.get(authorization[len("Bearer "):].strip())
    if user_id is None:
        raise HTTPException(401, "invalid or expired token")
    user = session.get(User, user_id)
    if not user or not user.is_active:
        raise HTTPException(401, "user not found")
    return user


def require_role(*roles: str):
    def _guard(user: Annotated[User, Depends(current_user)]) -> User:
        if user.role.value not in roles:
            raise HTTPException(403, f"role {user.role.value} is not permitted")
        return user
    return _guard


def require_seller(user: Annotated[User, Depends(require_role("seller"))],
                   session: Session = Depends(db)) -> SellerProfile:
    profile = session.query(SellerProfile).filter(SellerProfile.user_id == user.id).first()
    if not profile or profile.status != "approved":
        raise HTTPException(403, "seller profile is not approved")
    return profile
