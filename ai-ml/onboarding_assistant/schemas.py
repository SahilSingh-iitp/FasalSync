from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


Role = Literal['farmer', 'buyer']
Context = Literal['preauth', 'onboarding', 'listing', 'demand', 'marketplace']
Language = Literal['en', 'hi']


class ChatMessage(BaseModel):
    model_config = ConfigDict(extra='forbid')

    role: Literal['user', 'assistant']
    content: str = Field(min_length=1, max_length=2000)


class AssistantRequest(BaseModel):
    model_config = ConfigDict(extra='forbid')

    role: Role
    context: Context = 'marketplace'
    language: Language = 'en'
    message: str = Field(min_length=1, max_length=1200)
    history: list[ChatMessage] = Field(default_factory=list, max_length=12)
    state: dict[str, Any] = Field(default_factory=dict)

    @field_validator('message')
    @classmethod
    def message_must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError('Message cannot be blank')
        return value.strip()

    @field_validator('state')
    @classmethod
    def state_must_be_bounded(cls, value: dict[str, Any]) -> dict[str, Any]:
        if len(value) > 20:
            raise ValueError('Conversation state has too many fields')
        return value

    @model_validator(mode='after')
    def context_must_match_role(self):
        if self.context == 'listing' and self.role != 'farmer':
            raise ValueError('Only farmers can use listing assistance')
        if self.context == 'demand' and self.role != 'buyer':
            raise ValueError('Only buyers can use demand assistance')
        return self


ProviderFieldName = Literal[
    'crop', 'quantity', 'requested_quantity', 'unit', 'grade', 'location',
    'delivery_location', 'price_per_unit', 'max_price_per_unit', 'available_until',
    'required_by', 'allow_partial', 'business_name',
]


class ExtractedField(BaseModel):
    model_config = ConfigDict(extra='ignore')

    name: ProviderFieldName
    value: str = Field(min_length=1, max_length=220)
    evidence: str = Field(min_length=2, max_length=240)


class ProviderTurn(BaseModel):
    model_config = ConfigDict(extra='ignore')

    reply: str = Field(min_length=1, max_length=1600)
    extracted_fields: list[ExtractedField] = Field(
        default_factory=list,
        max_length=15,
        description='Only explicitly user-provided facts, each with a short exact evidence quote.',
    )
    follow_up_question: str | None = Field(default=None, max_length=400)


class AssistantResponse(BaseModel):
    reply: str
    state: dict[str, Any]
    missing_fields: list[str]
    follow_up_question: str | None
    ready_for_review: bool
    preview: dict[str, Any] | None
    provider_status: Literal['gemini', 'unavailable']
