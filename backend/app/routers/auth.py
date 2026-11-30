from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from app.core.config import COOKIE_SECURE, TRUST_PROXY
from app.services import auth as svc

router = APIRouter(prefix="/auth", tags=["auth"])


class RegisterIn(BaseModel):
    name: str = ""
    email: str = ""
    password: str = ""


class LoginIn(BaseModel):
    email: str = ""
    password: str = ""


class GoogleIn(BaseModel):
    access_token: str = ""


def _ip(request: Request) -> str:
    if TRUST_PROXY:  # only behind our own proxy (Nginx, Caddy): the real IP is in this header
        fwd = request.headers.get("x-forwarded-for", "")
        if fwd:
            return fwd.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _error(e: svc.AuthError) -> JSONResponse:
    return JSONResponse({"detail": e.message}, status_code=e.status)


def _start(response: Response, user: dict) -> dict:
    token = svc.create_session(user["id"])
    response.set_cookie(svc.COOKIE_NAME, token, max_age=svc.SESSION_DAYS * 86400, httponly=True,
                        samesite="lax", secure=COOKIE_SECURE, path="/")
    return {"user": user}


@router.get("/me")
def me(request: Request):
    return {"user": svc.user_for_token(request.cookies.get(svc.COOKIE_NAME))}


@router.post("/register")
def register(body: RegisterIn, request: Request, response: Response):
    try:
        svc.rate_limit(f"register:{_ip(request)}", 10, 3600)
        return _start(response, svc.register(body.name, body.email, body.password))
    except svc.AuthError as e:
        return _error(e)


@router.post("/login")
def login(body: LoginIn, request: Request, response: Response):
    try:
        svc.rate_limit(f"login-ip:{_ip(request)}", 30, 600)
        svc.rate_limit(f"login-email:{body.email.strip().lower()}", 8, 600)
        return _start(response, svc.login(body.email, body.password))
    except svc.AuthError as e:
        return _error(e)


@router.post("/google")
def google(body: GoogleIn, request: Request, response: Response):
    try:
        svc.rate_limit(f"google:{_ip(request)}", 20, 600)
        return _start(response, svc.google_login(body.access_token))
    except svc.AuthError as e:
        return _error(e)


@router.post("/logout")
def logout(request: Request, response: Response):
    svc.end_session(request.cookies.get(svc.COOKIE_NAME))
    response.delete_cookie(svc.COOKIE_NAME, path="/")
    return {"ok": True}


@router.get("/config")
def config():
    """Tells the website whether Google sign-in is switched on."""
    return {"google": bool(svc.GOOGLE_CLIENT_ID), "google_client_id": svc.GOOGLE_CLIENT_ID or None}
