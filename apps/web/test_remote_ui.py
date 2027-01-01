#!/usr/bin/env python3
"""Browser integration test with mocked Supabase Auth and Swara API.

Run against a local server:
    BASE_URL=http://127.0.0.1:4000 python3 apps/web/test_remote_ui.py
No real account, database, token, or AI provider is used.
"""
import json
import os
import re
from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("BASE_URL", "http://127.0.0.1:4000").rstrip("/")
USER_ID = "123e4567-e89b-42d3-a456-426614174000"
ENTRY_ID = "123e4567-e89b-42d3-a456-426614174001"
GOAL_ID = "123e4567-e89b-42d3-a456-426614174002"
SESSION_ID = "123e4567-e89b-42d3-a456-426614174003"
errors = []
requests_seen = []


def fulfill(route, payload, status=200):
    if status == 204:
        return route.fulfill(status=204, body="")
    route.fulfill(status=status, content_type="application/json", body=json.dumps(payload))


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context(service_workers="block", viewport={"width": 1280, "height": 900})
    page = context.new_page()
    page.set_default_timeout(10_000)
    page.on("pageerror", lambda error: errors.append(f"pageerror: {error}"))
    page.on("console", lambda message: errors.append(f"console {message.type}: {message.text}") if message.type == "error" else None)

    def api_handler(route):
        request = route.request
        path = request.url.split(BASE_URL, 1)[-1]
        method = request.method
        body = json.loads(request.post_data or "{}")
        requests_seen.append({"path": path, "method": method, "body": body, "authorization": request.headers.get("authorization")})
        if path == "/api/config":
            return fulfill(route, {"mode": "supabase", "supabaseUrl": "https://supabase.test", "supabasePublishableKey": "publishable-test", "aiMode": "configured"})
        if path == "/api/me" and method == "GET":
            return fulfill(route, {"profile": {"id": USER_ID, "ai_memory_consent": False}})
        if path == "/api/me/consent" and method == "PATCH":
            return fulfill(route, {"profile": {"id": USER_ID, "ai_memory_consent": body["ai_memory_consent"]}})
        if path == "/api/goals" and method == "GET":
            return fulfill(route, {"goals": []})
        if path == "/api/goals" and method == "POST":
            return fulfill(route, {"goal": {"id": GOAL_ID, "title": body["title"], "active": True}}, 201)
        if path == f"/api/goals/{GOAL_ID}" and method == "PATCH":
            return fulfill(route, {"goals": [{"id": GOAL_ID, "title": body["title"], "active": body.get("active", True)}]})
        if path == f"/api/goals/{GOAL_ID}" and method == "DELETE":
            return fulfill(route, None, 204)
        if path == "/api/journal" and method == "GET":
            return fulfill(route, {"entries": []})
        if path == "/api/journal" and method == "POST":
            return fulfill(route, {"entry": {"id": ENTRY_ID, "note": body.get("note"), "mood": body.get("mood"), "reflected_at": "2027-01-01T00:00:00Z"}}, 201)
        if path == "/api/sessions" and method == "GET":
            return fulfill(route, {"sessions": []})
        if path == "/api/sessions" and method == "POST":
            return fulfill(route, {"session": {"id": SESSION_ID, "kind": body["kind"]}}, 201)
        if path == "/api/affirmations" and method == "GET":
            return fulfill(route, {"completions": []})
        if path == "/api/affirmations" and method == "POST":
            return fulfill(route, {"completions": []}, 201)
        if path.startswith("/api/affirmations/") and method == "DELETE":
            return fulfill(route, None, 204)
        if path == "/api/companion/chat" and method == "POST":
            if body.get("message") == "uji classifier gagal":
                # Invalid successful payload exercises the same safe fallback path
                # without intentionally generating a browser console error.
                return fulfill(route, {"error": "AI unavailable"})
            if body.get("message") == "uji krisis classifier":
                return fulfill(route, {"reply": "Hubungi layanan darurat uji", "mode": "ai", "safetyEscalated": True})
            return fulfill(route, {"reply": "Jawaban backend uji", "mode": "ai", "agents": ["safety", "guide"], "memoryUsed": body.get("includeMemory", False)})
        if path == "/api/me/export" and method == "GET":
            return fulfill(route, {"exported_at": "2027-01-01T00:00:00Z", "data": {}})
        if path == "/api/me/data" and method == "DELETE":
            return fulfill(route, {"deleted": True})
        return fulfill(route, {"error": f"Unexpected mock route {method} {path}"}, 404)

    def auth_handler(route):
        request = route.request
        if request.url.startswith("https://supabase.test/auth/v1/token?grant_type=password"):
            return fulfill(route, {"access_token": "access-test", "refresh_token": "refresh-test", "expires_in": 3600, "user": {"id": USER_ID, "email": "test@example.com"}})
        return fulfill(route, {"error": "Unexpected auth route"}, 404)

    page.route("**/api/**", api_handler)
    page.route(re.compile(r"https://supabase\.test/auth/v1/.*"), auth_handler)
    page.goto(BASE_URL + "/", wait_until="networkidle")
    page.locator('.sidebar [data-view="privacy"]').click()
    assert page.locator("#authForm").is_visible()
    page.locator("#authEmail").fill("test@example.com")
    page.locator("#authPassword").fill("testing-password")
    page.locator("#authSubmit").click()
    page.wait_for_function("document.querySelector('#authForm').hidden === true")
    assert "Akun terhubung" in page.locator("#authStatus").inner_text()
    session = page.evaluate("sessionStorage.getItem('swara-kesadaran-auth-session')")
    assert "access-test" in session
    assert "access-test" not in page.evaluate("localStorage.getItem('swara-kesadaran-v2') || ''")
    # The client accepts both `/me` and `/api/me`; neither may create `/api/api/me`.
    assert page.evaluate("apiRequest('/me').then(result => result.profile.id)") == USER_ID
    assert all(not item["path"].startswith("/api/api/") for item in requests_seen)

    page.locator('.sidebar [data-view="privacy"]').click()
    page.locator(".switch").click()
    page.wait_for_function("document.querySelector('#memoryToggle').checked === true")
    page.wait_for_timeout(300)
    assert any(item["path"] == "/api/me/consent" and item["body"].get("ai_memory_consent") is True for item in requests_seen)

    page.locator('.sidebar [data-view="companion"]').click()
    page.locator("#companionInput").fill("Bantu refleksi uji")
    page.locator('#chatForm button[type="submit"]').click()
    page.wait_for_function("document.querySelector('#chatLog').textContent.includes('Jawaban backend uji')")
    chat_request = next(item for item in requests_seen if item["path"] == "/api/companion/chat")
    assert chat_request["body"]["agentMode"] == "multi"
    assert chat_request["body"]["includeMemory"] is True
    assert chat_request["authorization"] == "Bearer access-test"

    page.locator("#companionInput").fill("uji krisis classifier")
    page.locator('#chatForm button[type="submit"]').click()
    page.wait_for_function("document.querySelector('#chatLog').textContent.includes('Hubungi layanan darurat uji')")
    assert "Peringatan keselamatan" in page.locator("#chatStatus").inner_text()
    page.locator("#companionInput").fill("uji classifier gagal")
    page.locator('#chatForm button[type="submit"]').click()
    page.wait_for_function("document.querySelector('#chatLog').textContent.includes('tidak dapat menyelesaikan')")
    assert "Peringatan keselamatan" in page.locator("#chatStatus").inner_text()

    page.locator('.sidebar [data-view="journal"]').click()
    page.locator("#journalNote").fill("Refleksi remote uji")
    page.locator('#journalForm button[type="submit"]').click()
    page.wait_for_function("document.querySelector('#journalList').textContent.includes('Refleksi remote uji')")
    assert any(item["path"] == "/api/journal" and item["method"] == "POST" for item in requests_seen)

    page.locator('.sidebar [data-view="home"]').click()
    page.locator("#goalInput").fill("Tujuan remote uji")
    page.locator("#saveGoal").click()
    assert any(item["path"] == "/api/goals" and item["method"] == "POST" for item in requests_seen)
    page.wait_for_function(f"JSON.parse(localStorage.getItem('swara-kesadaran-v2')).goalId === '{GOAL_ID}'")
    page.locator("#goalInput").fill("Tujuan remote diperbarui")
    page.locator("#saveGoal").click()
    page.wait_for_function("JSON.parse(localStorage.getItem('swara-kesadaran-v2')).goal === 'Tujuan remote diperbarui'")
    assert any(item["path"] == f"/api/goals/{GOAL_ID}" and item["method"] == "PATCH" and item["body"].get("active") is True for item in requests_seen)
    page.locator("#goalInput").fill("")
    page.locator("#saveGoal").click()
    page.wait_for_function("JSON.parse(localStorage.getItem('swara-kesadaran-v2')).goalId === null")
    assert any(item["path"] == f"/api/goals/{GOAL_ID}" and item["method"] == "DELETE" for item in requests_seen)

    page.locator('.sidebar [data-view="affirmations"]').click()
    done_button = page.locator("#affirmationList [data-done]").first
    done_button.click()
    assert any(item["path"] == "/api/affirmations" and item["method"] == "POST" for item in requests_seen)
    done_button.click()
    page.wait_for_function("!JSON.parse(localStorage.getItem('swara-kesadaran-v2')).affirmations.includes('health')")
    assert any(item["path"] == "/api/affirmations/health" and item["method"] == "DELETE" for item in requests_seen)

    page.locator('.sidebar [data-view="sessions"]').click()
    page.locator("#playAudio").click()
    page.wait_for_function("document.querySelector('#audioStatus').textContent.includes('diputar')")
    page.locator("#stopAudio").click()
    assert any(item["path"] == "/api/sessions" and item["method"] == "POST" for item in requests_seen)

    page.on("dialog", lambda dialog: dialog.accept())
    page.locator('.sidebar [data-view="privacy"]').click()
    page.locator("#deleteData").click()
    page.wait_for_function("localStorage.getItem('swara-kesadaran-v2') !== null")
    assert any(item["path"] == "/api/me/data" and item["method"] == "DELETE" for item in requests_seen)
    assert not errors, errors
    browser.close()

print("Swara remote browser integration test: PASS (mocked Auth/API; no real credentials)")
