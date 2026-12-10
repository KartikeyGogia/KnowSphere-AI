class KnowSphereError(Exception):
    """Base domain exception for KnowSphere AI."""

    def __init__(self, detail: str, status_code: int = 500):
        self.detail = detail
        self.status_code = status_code
        super().__init__(detail)


class UnsupportedFileError(KnowSphereError):
    def __init__(self, detail: str):
        super().__init__(detail=detail, status_code=400)


class DocumentValidationError(KnowSphereError):
    def __init__(self, detail: str):
        super().__init__(detail=detail, status_code=400)


class DuplicateDocumentError(KnowSphereError):
    def __init__(self, detail: str):
        super().__init__(detail=detail, status_code=409)


class DocumentNotFoundError(KnowSphereError):
    def __init__(self, detail: str = "Document not found."):
        super().__init__(detail=detail, status_code=404)


class ConversationNotFoundError(KnowSphereError):
    def __init__(self, detail: str = "Conversation not found."):
        super().__init__(detail=detail, status_code=404)


class DocumentProcessingError(KnowSphereError):
    def __init__(self, detail: str):
        super().__init__(detail=detail, status_code=422)


class LLMConfigurationError(KnowSphereError):
    def __init__(self, detail: str):
        super().__init__(detail=detail, status_code=503)


class LLMProviderError(KnowSphereError):
    def __init__(self, detail: str):
        super().__init__(detail=detail, status_code=502)
