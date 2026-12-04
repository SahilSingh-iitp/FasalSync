import asyncio
import os

from .schemas import ProviderTurn


class GeminiUnavailable(RuntimeError):
    def __init__(self, message: str, reason: str = 'provider_error'):
        super().__init__(message)
        self.reason = reason


class GeminiProvider:
    """Gemini adapter kept separate from conversation and marketplace rules."""

    def __init__(self, api_key: str | None = None, model: str | None = None, timeout: float = 18):
        self.api_key = api_key if api_key is not None else os.getenv('GEMINI_API_KEY', '').strip()
        self.model = model or os.getenv('GEMINI_MODEL', 'gemini-3.8-flash').strip()
        self.timeout = timeout

    async def generate(self, system_instruction: str, user_prompt: str) -> ProviderTurn:
        if not self.api_key:
            raise GeminiUnavailable('Gemini API key is not configured', reason='missing_key')
        if not self.model:
            raise GeminiUnavailable('Gemini model is not configured', reason='missing_model')

        try:
            from google import genai
            from google.genai import types

            sdk_client = genai.Client(
                api_key=self.api_key,
                http_options=types.HttpOptions(
                    retry_options=types.HttpRetryOptions(
                        attempts=2,
                        initial_delay=0.5,
                        max_delay=1.0,
                        exp_base=2.0,
                        jitter=0.25,
                    ),
                ),
            )
            async with sdk_client.aio as client:
                response = await asyncio.wait_for(
                    client.models.generate_content(
                        model=self.model,
                        contents=user_prompt,
                        config=types.GenerateContentConfig(
                            system_instruction=system_instruction,
                            response_mime_type='application/json',
                            response_schema=ProviderTurn,
                            temperature=0.2,
                            max_output_tokens=800,
                        ),
                    ),
                    timeout=self.timeout,
                )
            if not response.text:
                raise GeminiUnavailable('Gemini returned an empty response')
            return ProviderTurn.model_validate_json(response.text)
        except GeminiUnavailable:
            raise
        except asyncio.TimeoutError as error:
            raise GeminiUnavailable('Gemini request timed out', reason='busy') from error
        except Exception as error:
            # Do not expose provider error details, request contents, or credentials to clients.
            status = getattr(error, 'code', None)
            if not isinstance(status, int):
                status = getattr(getattr(error, 'response', None), 'status_code', None)
            if status in {408, 429, 500, 502, 503, 504}:
                reason = 'busy'
            elif status in {401, 403, 404}:
                reason = 'configuration'
            else:
                reason = 'provider_error'
            raise GeminiUnavailable('Gemini could not process this turn', reason=reason) from error
