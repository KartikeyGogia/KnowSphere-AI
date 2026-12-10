from fastapi import APIRouter, Depends

from backend.dependencies import ServiceContainer, get_container
from backend.models.schemas import HealthResponse

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=HealthResponse)
def health_check(services: ServiceContainer = Depends(get_container)) -> HealthResponse:
    return HealthResponse(
        status="ok",
        app_name=services.settings.APP_NAME,
        llm_provider=services.llm.provider,
        llm_configured=services.llm.is_configured(),
        embedding_model=services.settings.EMBEDDING_MODEL_NAME,
        vector_store_chunks=services.vector_store.count_chunks(),
    )
