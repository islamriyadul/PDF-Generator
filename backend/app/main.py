from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import ALLOWED_ORIGINS, ENV
from app.core.history_middleware import FileHistoryMiddleware
from app.routers import auth, convert, tools

# Development only: lets a phone on your home network open the site
LAN_REGEX = (
    r"^http://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+"
    r"|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$"
)

app = FastAPI(title="PDF Generator API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_origin_regex=LAN_REGEX if ENV != "production" else None,
    allow_credentials=True,   # the login cookie must be allowed
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_middleware(FileHistoryMiddleware)   # writes "Recent activity" for logged-in users

app.include_router(convert.router)
app.include_router(tools.router)
app.include_router(auth.router)


@app.get("/")
def read_root():
    return {"message": "Backend is running"}