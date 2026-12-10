from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from backend.config import PROJECT_ROOT, get_settings
from backend.dependencies import build_services
from backend.routes import chat, dashboard, documents, health, search, summaries
from backend.utils.exceptions import KnowSphereError

FRONTEND_DIST_DIR = PROJECT_ROOT / "frontend" / "dist"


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

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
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

    index_file = FRONTEND_DIST_DIR / "index.html"
    if index_file.is_file():
        assets_dir = FRONTEND_DIST_DIR / "assets"
        if assets_dir.is_dir():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="frontend-assets")

        dist_root = FRONTEND_DIST_DIR.resolve()

        @app.get("/", include_in_schema=False)
        def serve_spa_root():
            return FileResponse(index_file)

        @app.get("/{full_path:path}", include_in_schema=False)
        def serve_spa_routes(full_path: str):
            if full_path == "api" or full_path.startswith("api/"):
                raise HTTPException(status_code=404, detail="API endpoint not found.")

            candidate = (FRONTEND_DIST_DIR / full_path).resolve()
            if candidate.is_relative_to(dist_root) and candidate.is_file():
                return FileResponse(candidate)
            return FileResponse(index_file)
    else:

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
