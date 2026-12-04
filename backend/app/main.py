from fastapi import Depends, FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import CarepointError
from app.dependencies.db import get_db
from app.routers import admin, appointments, auth, consultations, doctors

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Carepoint lightweight telemedicine REST API.",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(CarepointError)
def handle_carepoint_error(_request: Request, exc: CarepointError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.message, "code": exc.code},
    )


@app.exception_handler(RequestValidationError)
def handle_validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
    errors = [
        {
            "field": ".".join(str(part) for part in err["loc"] if part != "body"),
            "message": err["msg"],
        }
        for err in exc.errors()
    ]
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "detail": errors[0]["message"] if errors else "Validation error",
            "code": "VALIDATION_ERROR",
            "errors": errors,
        },
    )


@app.get("/", tags=["Health"])
def api_root() -> dict[str, str]:
    """Provide basic API discovery metadata."""
    return {
        "service": settings.app_name,
        "status": "running",
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health", tags=["Health"])
def health_check(db: Session = Depends(get_db)) -> JSONResponse:
    """Stateless health probe verifying database connectivity."""
    try:
        db.execute(text("SELECT 1"))
        return JSONResponse(
            status_code=status.HTTP_200_OK,
            content={"status": "ok", "database": "connected"},
        )
    except Exception:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"status": "degraded", "database": "unavailable"},
        )


app.include_router(auth.router)
app.include_router(doctors.router)
app.include_router(appointments.router)
app.include_router(consultations.router)
app.include_router(admin.router)
