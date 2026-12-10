from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from backend.config import get_settings
from backend.dependencies import build_services
from backend.routes import chat, dashboard, documents, health, search, summaries
from backend.utils.exceptions import KnowSphereError


def create_app() -> FastAPI:
    settings = get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        if not hasattr(app.state, "services") or app.state.services is None:
            app.state.services = build_services(settings)
        yield

    app = FastAPI(
        title=settings.APP_NAME,
        description="Intelligent Knowledge Management Platform powered by RAG, LangChain, Sentence Transformers, and ChromaDB.",
        version="1.0.0",
        lifespan=lifespan,
    )

    cors_origins = settings.cors_origins_list
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cors_origins,
        allow_credentials="*" not in cors_origins,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(KnowSphereError)
    async def knowsphere_exception_handler(_request: Request, exc: KnowSphereError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.detail, "error_type": type(exc).__name__},
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
        return JSONResponse(
            status_code=500,
            content={
                "detail": "An unexpected internal server error occurred.",
                "error_type": type(exc).__name__,
            },
        )

    api_prefix = "/api"
    app.include_router(health.router, prefix=api_prefix)
    app.include_router(dashboard.router, prefix=api_prefix)
    app.include_router(documents.router, prefix=api_prefix)
    app.include_router(chat.router, prefix=api_prefix)
    app.include_router(search.router, prefix=api_prefix)
    app.include_router(summaries.router, prefix=api_prefix)

    @app.get("/")
    def root():
        return {
            "name": settings.APP_NAME,
            "status": "running",
            "docs_url": "/docs",
            "health_url": "/api/health",
        }

    return app


app = create_app()

if __name__ == "__main__":
    import uvicorn

    cfg = get_settings()
    uvicorn.run(
        "backend.main:app",
        host=cfg.API_HOST,
        port=cfg.API_PORT,
        reload=cfg.APP_ENV == "development",
    )
