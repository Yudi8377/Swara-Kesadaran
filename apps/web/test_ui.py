#!/usr/bin/env python3
"""Smoke-test the self-contained web app with Playwright/Chromium.

Run a local server first, then:
    BASE_URL=http://127.0.0.1:4000 python3 apps/web/test_ui.py
The test uses a fresh browser context and does not log in or delete data.
"""
import os
from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("BASE_URL", "http://127.0.0.1:4000").rstrip("/")
errors = []

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context(service_workers="block", viewport={"width": 1280, "height": 900})
    page = context.new_page()
    page.set_default_timeout(10_000)
    page.on("pageerror", lambda error: errors.append(f"pageerror: {error}"))
    page.on("console", lambda message: errors.append(f"console {message.type}: {message.text}") if message.type == "error" else None)
    page.goto(BASE_URL + "/", wait_until="networkidle")

    assert page.locator("#view-home.active").count() == 1
    assert page.locator("#ritualModal").is_hidden()
    assert page.locator("#resetModal").is_hidden()

    page.locator('.sidebar [data-view="journal"]').click()
    page.locator("#journalNote").fill("Catatan uji browser: satu langkah kecil.")
    page.locator("#mood").select_option(label="Tenang")
    page.locator('#journalForm button[type="submit"]').click()
    page.locator("#journalList .entry").first.wait_for()
    assert "Catatan uji browser" in page.locator("#journalList").inner_text()

    page.locator('.sidebar [data-view="companion"]').click()
    page.locator("#companionInput").fill("Saya butuh ketenangan uji")
    page.locator('#chatForm button[type="submit"]').click()
    page.wait_for_function("document.querySelectorAll('#chatLog .message').length >= 2")
    stored = page.evaluate("localStorage.getItem('swara-kesadaran-v2') || ''")
    assert "Saya butuh ketenangan uji" not in stored
    assert "companion" not in stored
    if page.locator("#speakCompanion").is_enabled():
        page.locator("#speakCompanion").click()
        page.locator("#stopSpeaking").click()

    page.locator('.sidebar [data-view="sessions"]').click()
    page.locator("#audioStyle").select_option("both")
    page.locator("#musicPreset").select_option("nusantara")
    page.locator("#frequencyPreset").select_option("fokus")
    page.locator("#playAudio").click()
    page.wait_for_function("document.querySelector('#audioStatus').textContent.includes('diputar')")
    layers = page.evaluate("audioLayers.map(layer => layer.name)")
    assert "music" in layers and "binaural" in layers, layers
    page.locator("#stopAudio").click()
    assert page.evaluate("audioLayers.length") == 0
    assert "dihentikan" in page.locator("#audioStatus").inner_text()
    page.locator("#audioStyle").select_option("ambient")
    page.locator("#playAudio").click()
    page.wait_for_function("document.querySelector('#audioStatus').textContent.includes('diputar')")
    ambient_layers = page.evaluate("audioLayers.map(layer => layer.name)")
    assert "music" in ambient_layers and "binaural" in ambient_layers, ambient_layers
    page.locator("#stopAudio").click()
    page.locator("#audioStyle").select_option("frequency")
    page.locator("#playAudio").click()
    page.wait_for_function("document.querySelector('#audioStatus').textContent.includes('diputar')")
    assert page.evaluate("audioLayers.map(layer => layer.name)") == ["binaural"]
    page.locator("#stopAudio").click()
    page.locator("#audioStyle").select_option("both")
    assert page.locator("#audioLibraryList .audio-preset-card").count() == 12
    assert page.locator("#musicPreset option").count() == 12
    for kind in ["relaksasi", "fokus", "istirahat"]:
        assert page.locator(f'[data-session-select="{kind}"] option').count() == 12
        assert page.locator(f"[data-session={kind}]").is_visible()
    page.locator('[data-audio-category="fokus"]').click()
    assert page.locator("#audioLibraryList .audio-preset-card").count() == 12
    page.locator("#audioLibraryList [data-audio-preset]").first.click()
    page.wait_for_function("document.querySelector('#audioStatus').textContent.includes('diputar')")
    page.locator("#stopAudio").click()
    page.locator('[data-audio-category="Semua"]').click()
    for _ in range(2):
        page.locator("#playAudio").click()
        page.wait_for_function("document.querySelector('#audioStatus').textContent.includes('diputar')")
        page.locator("#stopAudio").click()

    page.locator("#view-sessions [data-open-ritual]").click()
    assert page.locator("#ritualModal").is_visible()
    page.locator("#closeRitual").click()
    assert page.locator("#ritualModal").is_hidden()

    page.locator('.sidebar [data-view="affirmations"]').click()
    done_button = page.locator("#affirmationList [data-done]").first
    done_button.click()
    assert "Dilakukan" in done_button.inner_text()
    done_button.click()
    assert page.locator("#affirmationList .affirmation-card").count() == 300
    assert page.locator("#affirmationList [data-speak-id]").count() == 300
    for category in ["Kesehatan", "Pemulihan", "Keuangan", "Usaha", "Relasi", "Spiritual", "Rumah", "Pembelajaran", "Keberanian", "Cinta diri", "Digital", "Kontribusi"]:
        page.locator(f'[data-category="{category}"]').click()
        assert page.locator("#affirmationList .affirmation-card").count() == 25, category
    page.locator('[data-category="Kesehatan"]').click()
    page.locator('[data-speak-id="health"]').click()
    page.locator("#stopAffirmationVoice").click()
    page.locator('[data-category="Semua"]').click()
    assert "25" in page.locator("#affirmationCount").inner_text() or "300" in page.locator("#affirmationCount").inner_text()
    page.locator('.sidebar [data-view="home"]').click()
    assert page.locator("#surpriseCard").is_visible()
    surprise_before = page.locator("#surpriseAffirmation").inner_text()
    page.locator("#surpriseNext").click()
    assert page.locator("#surpriseAffirmation").inner_text() != surprise_before
    page.locator('.sidebar [data-view="affirmations"]').click()
    page.locator("#openReset").click()
    assert page.locator("#resetModal").is_visible()
    page.locator("#finishReset").click()
    assert page.locator("#resetModal").is_hidden()

    page.locator('.sidebar [data-view="literasi"]').click()
    assert page.locator("#literacyDraftList .draft-card").count() == 6
    assert page.locator("#literacyDraftList blockquote").count() == 0
    assert page.locator("#literacyList [data-literacy-copy]").count() == 4
    assert page.locator("#licenseVaultList .license-entry").count() == 11

    # A malicious source URL must remain an attribute value, not create an event handler.
    injected = page.evaluate("""() => {
      literacyEntries.push({
        id: 'xss-regression', tradition: 'Uji', contentType: 'paraphrase_with_source',
        theme: 'Uji', summary: 'Uji', reviewStatus: 'draft',
        source: { title: 'Uji', reference: 'Uji', url: 'https://example.test/' + String.fromCharCode(34) + ' onmouseover=' + String.fromCharCode(34) + 'alert(1)' }
      });
      renderLiteracyDrafts();
      const link = [...document.querySelectorAll('#literacyDraftList a')].at(-1);
      return { href: link.getAttribute('href'), hasHandler: link.hasAttribute('onmouseover') };
    }""")
    assert injected["href"].startswith("https://"), injected
    assert injected["hasHandler"] is False, injected

    page.locator('.sidebar [data-view="privacy"]').click()
    assert page.locator("#authForm").is_hidden()
    terms_response = page.request.get(BASE_URL + "/terms.html")
    privacy_response = page.request.get(BASE_URL + "/privacy.html")
    assert terms_response.ok and privacy_response.ok
    assert "needs_source_review" in terms_response.text()
    assert "retensi provider" in privacy_response.text()
    normalized = page.evaluate("normalizeState({goal: 'uji', accessToken: 'secret', refreshToken: 'secret', companion: {raw: 'chat'}})")
    assert normalized["goal"] == "uji"
    assert "accessToken" not in normalized and "refreshToken" not in normalized and "companion" not in normalized
    remote_goals = page.evaluate("""() => {
      const oldGoal = state.goal; const oldId = state.goalId;
      const id = '123e4567-e89b-42d3-a456-426614174002';
      state.goal = 'Goal lama'; state.goalId = id;
      mergeRemoteData({goals: [{id, title: 'Goal nonaktif', active: false}]});
      const inactive = {goal: state.goal, goalId: state.goalId};
      state.goal = 'Goal lama'; state.goalId = id;
      mergeRemoteData({goals: []});
      const deleted = {goal: state.goal, goalId: state.goalId};
      state.goal = oldGoal; state.goalId = oldId; save();
      return {inactive, deleted};
    }""")
    assert remote_goals == {
        "inactive": {"goal": "", "goalId": None},
        "deleted": {"goal": "", "goalId": None},
    }, remote_goals
    assert not errors, errors
    browser.close()

print("Swara browser smoke test: PASS (no console/page errors)")
