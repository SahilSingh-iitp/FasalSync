import pytest
from pydantic import ValidationError

from onboarding_assistant.assistant import assist, review_listing
from onboarding_assistant.gemini_client import GeminiProvider, GeminiUnavailable
from onboarding_assistant.schemas import AssistantRequest, ProviderTurn


class FakeProvider:
    def __init__(self, turn=None, error=None):
        self.turn = turn
        self.error = error
        self.system_instruction = ''
        self.user_prompt = ''

    async def generate(self, system_instruction, user_prompt):
        self.system_instruction = system_instruction
        self.user_prompt = user_prompt
        if self.error:
            raise self.error
        return self.turn


def farmer_listing_request(message, state=None, history=None):
    return AssistantRequest(
        role='farmer', context='listing', message=message,
        state=state or {}, history=history or [],
    )


@pytest.mark.asyncio
async def test_farmer_listing_is_structured_but_requires_review():
    message = 'I have 50 quintals of wheat in Kanpur, standard grade, at 2700 rupees per quintal.'
    provider = FakeProvider(ProviderTurn(
        reply='I have prepared a draft from the details you shared.',
        extracted_fields=[
            {'name': 'crop', 'value': 'Wheat', 'evidence': 'wheat'},
            {'name': 'quantity', 'value': '50', 'evidence': '50 quintals'},
            {'name': 'unit', 'value': 'quintal', 'evidence': 'quintals'},
            {'name': 'grade', 'value': 'standard', 'evidence': 'standard grade'},
            {'name': 'location', 'value': 'Kanpur', 'evidence': 'Kanpur'},
            {'name': 'price_per_unit', 'value': '2700', 'evidence': '2700 rupees per quintal'},
        ],
    ))

    result = await assist(farmer_listing_request(message), provider)

    assert result.provider_status == 'gemini'
    assert result.ready_for_review is True
    assert result.preview['crop'] == 'Wheat'
    assert result.preview['quantity'] == 50
    assert result.preview['pricePerUnit'] == 2700
    assert result.preview['description'].startswith('Standard grade Wheat from Kanpur')


@pytest.mark.asyncio
async def test_unquoted_or_invalid_extractions_are_not_added_to_state():
    provider = FakeProvider(ProviderTurn(
        reply='How much produce do you have?',
        extracted_fields=[
            {'name': 'crop', 'value': 'Wheat', 'evidence': 'tomatoes'},
            {'name': 'quantity', 'value': '50', 'evidence': '50'},
            {'name': 'unit', 'value': 'quintal', 'evidence': 'quintal'},
            {'name': 'price_per_unit', 'value': '1e20', 'evidence': '50'},
        ],
    ))

    result = await assist(farmer_listing_request('I have some produce.'), provider)

    assert result.state == {}
    assert 'crop' in result.missing_fields
    assert result.ready_for_review is False


@pytest.mark.asyncio
async def test_user_correction_replaces_prior_value_when_supported_by_quote():
    provider = FakeProvider(ProviderTurn(
        reply='Updated the crop to wheat.',
        extracted_fields=[{'name': 'crop', 'value': 'Wheat', 'evidence': 'Actually this is wheat'}],
    ))
    result = await assist(
        farmer_listing_request(
            'Actually this is wheat',
            state={'crop': 'Rice', 'email': 'private@example.test'},
            history=[{'role': 'user', 'content': 'This is rice'}],
        ),
        provider,
    )

    assert result.state == {'crop': 'Wheat'}
    assert 'private@example.test' not in provider.user_prompt
    assert 'password=' not in provider.user_prompt


@pytest.mark.asyncio
async def test_latest_message_redacts_contact_and_credentials_before_provider():
    provider = FakeProvider(ProviderTurn(reply='I can help with your listing.'))
    await assist(
        farmer_listing_request('My phone is +91 98765 43210 and password is secret123.'),
        provider,
    )

    assert '+91 98765 43210' not in provider.user_prompt
    assert 'secret123' not in provider.user_prompt
    assert '[phone number removed]' in provider.user_prompt
    assert '[credential removed]' in provider.user_prompt


@pytest.mark.asyncio
async def test_buyer_demand_is_role_specific_and_missing_values_are_asked_for():
    request = AssistantRequest(
        role='buyer', context='demand', message='I need 100 kg of premium rice in Kanpur, delivery within sometime.',
    )
    provider = FakeProvider(ProviderTurn(
        reply='I have the crop, amount, grade, and location.',
        extracted_fields=[
            {'name': 'crop', 'value': 'rice', 'evidence': 'rice'},
            {'name': 'requested_quantity', 'value': '100', 'evidence': '100 kg'},
            {'name': 'unit', 'value': 'kg', 'evidence': 'kg'},
            {'name': 'grade', 'value': 'premium', 'evidence': 'premium'},
            {'name': 'delivery_location', 'value': 'Kanpur', 'evidence': 'Kanpur'},
            {'name': 'required_by', 'value': 'not-a-date', 'evidence': 'within sometime'},
        ],
    ))

    result = await assist(request, provider)

    assert result.ready_for_review is True
    assert result.preview['requestedQuantity'] == 100
    assert result.preview['requiredBy'] is None
    assert result.preview['maxPricePerUnit'] is None
    assert result.preview['allowPartial'] is True


@pytest.mark.asyncio
async def test_hindi_turn_keeps_response_language_and_role_context():
    provider = FakeProvider(ProviderTurn(reply='आपकी फसल कौन-सी है?'))
    request = AssistantRequest(role='farmer', context='onboarding', language='hi', message='मुझे शुरुआत में मदद चाहिए।')

    result = await assist(request, provider)

    assert 'आपकी फसल' in result.reply
    assert 'Hindi' in provider.system_instruction
    assert 'farmer' in provider.system_instruction


@pytest.mark.asyncio
async def test_preauth_guidance_does_not_extract_or_preview_personal_data():
    provider = FakeProvider(ProviderTurn(
        reply='You can choose a farmer or buyer account. Never share your password here.',
        extracted_fields=[
            {'name': 'location', 'value': 'Kanpur', 'evidence': 'Kanpur'},
            {'name': 'business_name', 'value': 'Farm Shop', 'evidence': 'Farm Shop'},
        ],
    ))
    request = AssistantRequest(
        role='buyer', context='preauth', message='I am in Kanpur and my shop is Farm Shop.',
    )

    result = await assist(request, provider)

    assert result.state == {}
    assert result.preview is None
    assert result.ready_for_review is False
    assert result.missing_fields == []
    assert 'preauth mode' in provider.system_instruction


@pytest.mark.asyncio
async def test_provider_failure_returns_safe_and_actionable_fallback():
    result = await assist(
        farmer_listing_request('Help me list my produce'),
        FakeProvider(error=GeminiUnavailable('provider detail must not leak', reason='busy')),
    )

    assert result.provider_status == 'unavailable'
    assert result.preview is None
    assert result.ready_for_review is False
    assert 'temporarily busy' in result.reply
    assert 'GEMINI_API_KEY' not in result.reply
    assert 'provider detail' not in result.reply


@pytest.mark.asyncio
async def test_missing_key_explains_setup_without_calling_gemini():
    result = await assist(farmer_listing_request('Help me list produce'), GeminiProvider(api_key=''))

    assert result.provider_status == 'unavailable'
    assert result.preview is None
    assert 'GEMINI_API_KEY' in result.reply


def test_listing_context_cannot_be_requested_by_a_buyer():
    with pytest.raises(ValidationError):
        AssistantRequest(role='buyer', context='listing', message='List wheat')


def test_missing_gemini_api_key_fails_closed_without_calling_sdk():
    with pytest.raises(GeminiUnavailable, match='not configured'):
        import asyncio
        asyncio.run(GeminiProvider(api_key='').generate('system', 'user'))


def test_provider_schema_avoids_unbounded_maps_unsupported_by_gemini_developer_api():
    schema = ProviderTurn.model_json_schema()
    pending = [schema]
    while pending:
        current = pending.pop()
        if isinstance(current, dict):
            assert 'additionalProperties' not in current
            pending.extend(current.values())
        elif isinstance(current, list):
            pending.extend(current)


def test_legacy_listing_review_contract_is_preserved():
    result = review_listing({'crop': 'tomato'})
    assert 'quantity' in result['missing_fields']
    assert result['requires_farmer_approval'] is True
