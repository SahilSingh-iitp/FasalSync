from fastapi.testclient import TestClient

from main import app
import onboarding_assistant.routes as assistant_routes


def test_chat_route_returns_structured_turn(monkeypatch):
    async def fake_assist(payload):
        return {
            'reply': f'Hello, {payload.role}.', 'state': {}, 'missing_fields': [],
            'follow_up_question': None, 'ready_for_review': False, 'preview': None,
            'provider_status': 'gemini',
        }

    monkeypatch.setattr(assistant_routes, 'assist', fake_assist)
    response = TestClient(app).post('/assistant/chat', json={
        'role': 'farmer', 'context': 'onboarding', 'message': 'How do I get started?',
    })

    assert response.status_code == 200
    assert response.json()['provider_status'] == 'gemini'
    assert response.json()['reply'] == 'Hello, farmer.'


def test_chat_route_rejects_role_context_mismatch():
    response = TestClient(app).post('/assistant/chat', json={
        'role': 'buyer', 'context': 'listing', 'message': 'Create a listing',
    })

    assert response.status_code == 422


def test_chat_route_accepts_pre_auth_guidance_context(monkeypatch):
    async def fake_assist(payload):
        assert payload.role == 'buyer'
        assert payload.context == 'preauth'
        return {
            'reply': 'Buyers can browse produce and post a demand.', 'state': {},
            'missing_fields': [], 'follow_up_question': None, 'ready_for_review': False,
            'preview': None, 'provider_status': 'gemini',
        }

    monkeypatch.setattr(assistant_routes, 'assist', fake_assist)
    response = TestClient(app).post('/assistant/chat', json={
        'role': 'buyer', 'context': 'preauth', 'message': 'How do buyers use FasalSync?',
    })

    assert response.status_code == 200
    assert response.json()['preview'] is None


def test_legacy_listing_review_endpoint_remains_available():
    response = TestClient(app).post('/assistant/review', json={'draft': {'crop': 'tomato'}})
    assert response.status_code == 200
    assert response.json()['requires_farmer_approval'] is True
