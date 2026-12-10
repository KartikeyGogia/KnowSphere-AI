from typing import List

from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import BaseMessage

from backend.config import Settings
from backend.utils.exceptions import LLMConfigurationError, LLMProviderError


class LLMService:
    """Unified LangChain LLM wrapper supporting Google Gemini and OpenAI."""

    def __init__(self, settings: Settings):
        self.settings = settings

    @property
    def provider(self) -> str:
        return (self.settings.LLM_PROVIDER or "gemini").strip().lower()

    @property
    def active_model_name(self) -> str:
        if self.provider == "openai":
            return self.settings.OPENAI_MODEL
        return self.settings.GEMINI_MODEL

    def is_configured(self) -> bool:
        if self.provider == "openai":
            return bool(self.settings.OPENAI_API_KEY.strip())
        if self.provider == "gemini":
            return bool(self.settings.GEMINI_API_KEY.strip())
        return False

    def _build_chat_model(self) -> BaseChatModel:
        if self.provider == "gemini":
            api_key = self.settings.GEMINI_API_KEY.strip()
            if not api_key:
                raise LLMConfigurationError(
                    "GEMINI_API_KEY is not configured. Add your Google Gemini API key to backend/.env."
                )
            from langchain_google_genai import ChatGoogleGenerativeAI

            return ChatGoogleGenerativeAI(
                model=self.settings.GEMINI_MODEL,
                google_api_key=api_key,
                temperature=self.settings.LLM_TEMPERATURE,
                max_output_tokens=self.settings.LLM_MAX_TOKENS,
            )

        if self.provider == "openai":
            api_key = self.settings.OPENAI_API_KEY.strip()
            if not api_key:
                raise LLMConfigurationError(
                    "OPENAI_API_KEY is not configured. Add your OpenAI API key to backend/.env."
                )
            from langchain_openai import ChatOpenAI

            return ChatOpenAI(
                model=self.settings.OPENAI_MODEL,
                api_key=api_key,
                temperature=self.settings.LLM_TEMPERATURE,
                max_tokens=self.settings.LLM_MAX_TOKENS,
            )

        raise LLMConfigurationError(
            f"Unsupported LLM_PROVIDER '{self.provider}'. Supported values are 'gemini' or 'openai'."
        )

    def generate(self, messages: List[BaseMessage]) -> str:
        model = self._build_chat_model()
        try:
            response = model.invoke(messages)
        except LLMConfigurationError:
            raise
        except Exception as exc:
            raise LLMProviderError(
                f"LLM provider ({self.provider}/{self.active_model_name}) failed: {exc}"
            ) from exc

        content = response.content
        if isinstance(content, list):
            parts = []
            for block in content:
                if isinstance(block, dict) and "text" in block:
                    parts.append(block["text"])
                else:
                    parts.append(str(block))
            return "\n".join(parts).strip()
        return str(content).strip()
