from fastapi import APIRouter, BackgroundTasks, Request, Response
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


class ForgotIn(BaseModel):
    email: str = ""


class ResetIn(BaseModel):
    token: str = ""
    new_password: str = ""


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


def _logged_in(request: Request):
    return svc.user_for_token(request.cookies.get(svc.COOKIE_NAME))


@router.get("/history")
def history(request: Request):
    user = _logged_in(request)
    if not user:
        return JSONResponse({"detail": "Please log in first."}, status_code=401)
    return {"items": svc.get_history(user["id"], 10)}


@router.delete("/history/{item_id}")
def history_delete(item_id: int, request: Request):
    user = _logged_in(request)
    if not user:
        return JSONResponse({"detail": "Please log in first."}, status_code=401)
    if not svc.delete_history_item(user["id"], item_id):
        return JSONResponse({"detail": "Item not found."}, status_code=404)
    return {"ok": True}


@router.delete("/history")
def history_clear(request: Request):
    user = _logged_in(request)
    if not user:
        return JSONResponse({"detail": "Please log in first."}, status_code=401)
    svc.clear_history(user["id"])
    return {"ok": True}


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


@router.post("/forgot-password")
def forgot_password(body: ForgotIn, request: Request, background: BackgroundTasks):
    """Always answers the same, so nobody can use this to find out which emails have an account."""
    try:
        email = body.email.strip().lower()
        svc.rate_limit(f"forgot-ip:{_ip(request)}", 10, 3600)
        svc.rate_limit(f"forgot-email:{email}", 3, 3600)   # also stops someone filling an inbox with emails
        found = svc.start_password_reset(email)
    except svc.AuthError as e:
        return _error(e)
    if found:
        background.add_task(svc.send_reset_email, *found)   # sending after the answer keeps the reply time the same
    return {"ok": True}


@router.post("/reset-password")
def reset_password(body: ResetIn, request: Request):
    try:
        svc.rate_limit(f"reset-ip:{_ip(request)}", 20, 600)
        svc.reset_password(body.token, body.new_password)
        return {"ok": True}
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
