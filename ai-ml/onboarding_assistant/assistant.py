import math
import re
import unicodedata
from datetime import date
from typing import Any

from .gemini_client import GeminiProvider, GeminiUnavailable
from .prompts import SYSTEM_PROMPT, build_user_prompt
from .schemas import AssistantRequest, AssistantResponse, ProviderTurn


_ROLE_FIELDS = {
    ('farmer', 'listing'): {
        'crop', 'quantity', 'unit', 'grade', 'location', 'price_per_unit', 'available_until',
    },
    ('buyer', 'demand'): {
        'crop', 'requested_quantity', 'unit', 'grade', 'delivery_location', 'max_price_per_unit',
        'required_by', 'allow_partial',
    },
    ('farmer', 'onboarding'): {'location'},
    ('buyer', 'onboarding'): {'location', 'business_name'},
}
_SUPPORTED_UNITS = {
    'kg': 'kg', 'kilogram': 'kg', 'kilograms': 'kg',
    'quintal': 'quintal', 'quintals': 'quintal',
    'tonne': 'tonne', 'tonnes': 'tonne', 'metric ton': 'tonne', 'metric tons': 'tonne',
}
_QUESTIONS = {
    'en': {
        'crop': 'Which crop would you like to list or request?',
        'quantity': 'How much produce do you have available?',
        'requested_quantity': 'How much produce do you need?',
        'unit': 'Which unit should I use: kg, quintal, or tonne?',
        'grade': 'What grade or quality description should I use? You can say standard if you are unsure.',
        'location': 'Which village, town, or district is the produce located in?',
        'delivery_location': 'Where should the buyer receive the produce?',
        'price_per_unit': 'What asking price should I include per unit?',
        'available_until': 'Until when will this listing be available? You can also say there is no end date.',
    },
    'hi': {
        'crop': 'आप कौन-सी फसल की लिस्टिंग या मांग करना चाहते हैं?',
        'quantity': 'आपके पास कितनी उपज उपलब्ध है?',
        'requested_quantity': 'आपको कितनी उपज चाहिए?',
        'unit': 'कौन-सी इकाई रखें: किलो, क्विंटल या टन?',
        'grade': 'उपज की गुणवत्ता या ग्रेड क्या लिखें? निश्चित न हों तो सामान्य कह सकते हैं।',
        'location': 'उपज किस गांव, कस्बे या जिले में है?',
        'delivery_location': 'उपज किस जगह पहुंचानी है?',
        'price_per_unit': 'हर इकाई के लिए क्या बिक्री मूल्य लिखें?',
        'available_until': 'यह लिस्टिंग कब तक उपलब्ध रहेगी? आप यह भी कह सकते हैं कि इसकी कोई अंतिम तारीख नहीं है।',
    },
}


def review_listing(draft: dict):
    """Backward-compatible deterministic review endpoint used by the MVP."""
    required_fields = ['crop', 'quantity', 'unit', 'grade', 'location', 'price_per_unit']
    missing = [field for field in required_fields if draft.get(field) in (None, '')]
    crop = draft.get('crop') or 'produce'
    return {
        'suggested_title': f'Fresh {crop} available from farmer' if crop != 'produce' else 'Fresh produce listing',
        'missing_fields': missing,
        'description': 'Review the details and complete any missing fields before publishing.',
        'requires_farmer_approval': True,
    }


def _redact_private_text(text: str) -> str:
    text = re.sub(r'\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b', '[email removed]', text, flags=re.I)
    text = re.sub(r'\b(?:password|passcode|otp|pin)\s*(?:is|:|=)?\s*\S+', '[credential removed]', text, flags=re.I)
    text = re.sub(r'(?<!\w)(?:\+?\d[\d\s().-]{7,}\d)(?!\w)', '[phone number removed]', text)
    return text[:2000]


def _valid_value(key: str, value: Any) -> Any:
    if key in {'crop', 'grade', 'location', 'delivery_location', 'business_name'}:
        if not isinstance(value, str):
            return None
        value = value.strip()
        limits = {'crop': 120, 'grade': 60, 'location': 220, 'delivery_location': 220, 'business_name': 180}
        if not value or len(value) > limits[key] or re.search(r'\b(certified|organic certified)\b', value, re.I):
            return None
        return value
    if key == 'unit':
        return _SUPPORTED_UNITS.get(str(value).strip().lower())
    if key in {'quantity', 'requested_quantity', 'price_per_unit', 'max_price_per_unit'}:
        try:
            number = float(value)
        except (TypeError, ValueError):
            return None
        upper_bound = 1_000_000 if key in {'quantity', 'requested_quantity'} else 1_000_000_000
        if not math.isfinite(number) or number < 0 or number > upper_bound:
            return None
        if key in {'quantity', 'requested_quantity'} and number <= 0:
            return None
        return number
    if key in {'available_until', 'required_by'}:
        if isinstance(value, str) and value.strip().lower() in {'no expiry', 'no end date', 'none', 'कोई अंतिम तारीख नहीं'}:
            return '' if key == 'available_until' else None
        if not isinstance(value, str):
            return None
        try:
            date.fromisoformat(value.strip())
        except ValueError:
            return None
        return value.strip()
    if key == 'allow_partial':
        if isinstance(value, bool):
            return value
        if isinstance(value, str):
            normalized = value.strip().casefold()
            if normalized in {'yes', 'true', 'allow', 'allowed'}:
                return True
            if normalized in {'no', 'false', 'disallow', 'not allowed'}:
                return False
        return None
    if key == 'buyer_type' and value in {'individual', 'business'}:
        return value
    return None


def validate_state(state: dict[str, Any], role: str, context: str) -> dict[str, Any]:
    allowed_fields = _ROLE_FIELDS.get((role, context), set())
    normalized = {}
    for key, raw_value in state.items():
        if key not in allowed_fields:
            continue
        value = _valid_value(key, raw_value)
        if value is not None or (key == 'available_until' and raw_value == ''):
            normalized[key] = value
    return normalized


def _user_texts(request: AssistantRequest) -> list[str]:
    return [message.content for message in request.history if message.role == 'user'] + [request.message]


def _evidence_is_user_supplied(evidence: str, user_texts: list[str]) -> bool:
    quote = unicodedata.normalize('NFKC', evidence).casefold().strip()
    if len(quote) < 2:
        return False
    return any(quote in unicodedata.normalize('NFKC', text).casefold() for text in user_texts)


def _merge_extracted_fields(request: AssistantRequest, prior: dict, turn: ProviderTurn) -> dict:
    allowed_fields = _ROLE_FIELDS.get((request.role, request.context), set())
    merged = dict(prior)
    texts = _user_texts(request)
    for extracted in turn.extracted_fields:
        key = extracted.name
        raw_value = extracted.value
        if key not in allowed_fields:
            continue
        if not _evidence_is_user_supplied(extracted.evidence, texts):
            continue
        value = _valid_value(key, raw_value)
        if value is not None or (key == 'available_until' and raw_value == ''):
            merged[key] = value
    return merged


def _missing_fields(role: str, context: str, state: dict) -> list[str]:
    if (role, context) == ('farmer', 'listing'):
        required = ['crop', 'quantity', 'unit', 'grade', 'location', 'price_per_unit']
        return [key for key in required if state.get(key) is None]
    if (role, context) == ('buyer', 'demand'):
        required = ['crop', 'requested_quantity', 'unit', 'grade', 'delivery_location']
        return [key for key in required if state.get(key) is None]
    if context == 'onboarding':
        return ['location'] if not state.get('location') else []
    return []


def _preview(role: str, context: str, state: dict) -> dict | None:
    if context == 'onboarding' and state.get('location'):
        if role == 'farmer':
            return {'kind': 'profile', 'role': 'farmer', 'location': state['location']}
        return {
            'kind': 'profile', 'role': 'buyer', 'location': state['location'],
            'businessName': state.get('business_name') or '',
        }
    if (role, context) == ('farmer', 'listing'):
        if _missing_fields(role, context, state):
            return None
        crop = state['crop']
        grade = state['grade']
        description = f"{grade.capitalize()} grade {crop} from {state['location']}. Details are supplied by the farmer and should be reviewed before publishing."
        if state.get('available_until'):
            description += f" Available until {state['available_until']}."
        return {
            'kind': 'listing', 'crop': crop, 'quantity': state['quantity'], 'unit': state['unit'],
            'grade': grade, 'location': state['location'], 'pricePerUnit': state['price_per_unit'],
            'availableUntil': state.get('available_until') or '', 'description': description,
        }
    if (role, context) == ('buyer', 'demand'):
        if _missing_fields(role, context, state):
            return None
        return {
            'kind': 'demand', 'crop': state['crop'], 'requestedQuantity': state['requested_quantity'],
            'unit': state['unit'], 'grade': state['grade'],
            'deliveryLocation': state['delivery_location'],
            'maxPricePerUnit': state.get('max_price_per_unit'),
            'requiredBy': state.get('required_by'),
            'allowPartial': state.get('allow_partial', True),
        }
    return None


def _fallback_reply(request: AssistantRequest, reason: str) -> str:
    if request.context == 'preauth':
        if request.language == 'hi':
            return 'मैं अभी उपलब्ध फॉर्म से शुरुआत में मदद कर सकता हूँ। किसान खाता चुनकर उपज की लिस्टिंग और खरीदारों के अनुरोधों का जवाब दे सकते हैं। खरीदार उपज खोज सकते हैं, ऑर्डर दे सकते हैं या अपनी मांग पोस्ट कर सकते हैं।'
        return 'I can still guide you through the forms. Farmers can list produce and respond to buyer requests. Buyers can browse produce, place orders, or post a demand. Choose the account type that fits what you want to do.'
    if request.language == 'hi':
        if reason == 'missing_key':
            return 'AI सहायक अभी सेट अप नहीं है। आप इस पेज के फॉर्म से काम जारी रख सकते हैं। व्यवस्थापक GEMINI_API_KEY सेट करके इसे चालू कर सकते हैं।'
        return 'Gemini सहायक अभी व्यस्त है या जवाब नहीं दे पा रहा। कृपया थोड़ी देर बाद फिर कोशिश करें या इस पेज के फॉर्म से काम जारी रखें।'
    if reason == 'missing_key':
        return 'The AI assistant is not configured yet. Continue with the form; an administrator needs to set GEMINI_API_KEY to enable Gemini replies.'
    return 'The Gemini assistant is temporarily busy or unreachable. Please try again shortly, or continue with the form on this page.'


async def assist(request: AssistantRequest, provider=None) -> AssistantResponse:
    provider = provider or GeminiProvider()
    prior_state = validate_state(request.state, request.role, request.context)
    language_name = 'Hindi' if request.language == 'hi' else 'English'
    safe_history = [
        {'role': item.role, 'content': _redact_private_text(item.content)}
        for item in request.history[-12:]
    ]
    system_instruction = SYSTEM_PROMPT.format(
        role=request.role,
        context=request.context,
        language_name=language_name,
    )
    user_prompt = build_user_prompt(request, prior_state, safe_history, _redact_private_text(request.message))

    try:
        turn = await provider.generate(system_instruction, user_prompt)
        state = _merge_extracted_fields(request, prior_state, turn)
        missing = _missing_fields(request.role, request.context, state)
        follow_up = turn.follow_up_question
        if missing and not follow_up:
            follow_up = _QUESTIONS[request.language].get(missing[0])
        reply = turn.reply.strip()
        if follow_up and follow_up.casefold() not in reply.casefold():
            reply = f'{reply}\n\n{follow_up}'
        return AssistantResponse(
            reply=reply,
            state=state,
            missing_fields=missing,
            follow_up_question=follow_up,
            ready_for_review=_preview(request.role, request.context, state) is not None,
            preview=_preview(request.role, request.context, state),
            provider_status='gemini',
        )
    except GeminiUnavailable as error:
        missing = _missing_fields(request.role, request.context, prior_state)
        return AssistantResponse(
            reply=_fallback_reply(request, error.reason),
            state=prior_state,
            missing_fields=missing,
            follow_up_question=None,
            ready_for_review=False,
            preview=None,
            provider_status='unavailable',
        )
