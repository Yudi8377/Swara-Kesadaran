#!/usr/bin/env python3
"""Verify phrase-paced affirmation narration with a mocked device speech engine.

Run a local server first:
    BASE_URL=http://127.0.0.1:4002 python3 apps/web/test_narration.py
No real voice, network speech service, or audio output is used.
"""
import os
from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("BASE_URL", "http://127.0.0.1:4002").rstrip("/")

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context(service_workers="block")
    page = context.new_page()
    page.set_default_timeout(10_000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(BASE_URL + "/", wait_until="networkidle")
    page.locator('.sidebar [data-view="affirmations"]').click()

    # Check the complete phrase script, including pauses around small action parts.
    script = page.evaluate("""() => {
      const item = affirmations.find(entry => entry.id === 'health');
      return guidanceSegments(item).map(segment => ({ text: segment.text, pauseAfter: segment.pauseAfter }));
    }""")
    assert script[0]["text"] == "Saya di sini untuk menemani Anda.", script
    assert script[1]["text"].startswith("Duduk atau berdiri"), script
    assert any(segment["text"] == "Minum air" for segment in script), script
    assert any(segment["text"] == "dan" for segment in script), script
    assert any(segment["text"].startswith("Tarik napas perlahan") for segment in script), script
    assert any(segment["text"].startswith("lalu hembuskan") for segment in script), script
    assert any("Saya merawat tubuh saya" in segment["text"] for segment in script), script
    assert "perawatan yang tepat" in script[-1]["text"], script
    sentence_script = page.evaluate("""() => guidanceSegments(
      affirmations.find(entry => entry.id === 'health-02')
    ).map(segment => segment.text)""")
    assert len(sentence_script) >= 11, sentence_script
    assert any(segment.startswith("“Saya merawat tubuh saya dengan sabar.") for segment in sentence_script), sentence_script
    assert any(segment.startswith("Saya melakukannya sedikit demi sedikit.") for segment in sentence_script), sentence_script
    assert all(segment["pauseAfter"] == 2500 for segment in script[:-1]), script
    assert script[-1]["pauseAfter"] == 0, script
    invalid_scripts = page.evaluate("""() => affirmations.filter(item => {
      const segments = guidanceSegments(item);
      return segments.some(segment => !segment.text.trim()) ||
        segments.at(-1).pauseAfter !== 0 ||
        segments.slice(0, -1).some(segment => segment.pauseAfter !== 2500);
    }).map(item => item.id)""")
    assert not invalid_scripts, invalid_scripts

    # Check the recommendation heuristic without assigning mock voice objects to
    # a real utterance. The actual narration test below still uses device voices.
    recommendation = page.evaluate("""() => {
      const original = window.speechSynthesis.getVoices;
      window.speechSynthesis.getVoices = () => [
        { name: 'English default', lang: 'en-US', localService: false },
        { name: 'Indonesia Lokal', lang: 'id-ID', localService: true },
        { name: 'Indonesia Neural', lang: 'id-ID', localService: true },
      ];
      populateVoiceOptions();
      const result = {
        value: document.querySelector('#affirmationVoiceSelect').value,
        selected: selectedVoice('#affirmationVoiceSelect')?.name,
        first: voiceChoices()[0]?.name,
      };
      window.speechSynthesis.getVoices = original;
      availableVoices = [];
      populateVoiceOptions();
      return result;
    }""")
    assert recommendation["value"] == "auto", recommendation
    assert recommendation["selected"] == "Indonesia Neural", recommendation
    assert recommendation["first"] == "Indonesia Neural", recommendation

    # Replace only the browser speech methods. Utterance objects remain real so
    # rate, pitch, volume, language, and callback behavior are exercised.
    page.evaluate("""() => {
      window.__narrationSpoken = [];
      window.__narrationCancels = 0;
      window.speechSynthesis.speak = utterance => window.__narrationSpoken.push(utterance);
      window.speechSynthesis.cancel = () => { window.__narrationCancels += 1; };
    }""")
    page.locator('[data-speak-id="health"]').click()
    first = page.evaluate("""() => {
      const item = window.__narrationSpoken[0];
      return item && { text: item.text, rate: item.rate, pitch: item.pitch, volume: item.volume, lang: item.lang };
    }""")
    assert first and first["text"].startswith("Saya di sini"), first
    assert abs(first["rate"] - 0.72) < 0.001, first
    assert abs(first["volume"] - 0.55) < 0.001 and abs(first["pitch"] - 0.78) < 0.001, first
    assert first["lang"] == "id-ID", first

    # The first phrase pause must last 2.5 seconds before the next phrase.
    page.evaluate("() => window.__narrationSpoken[0].onend()")
    page.wait_for_timeout(1600)
    assert page.evaluate("window.__narrationSpoken.length") == 1, "next phrase started before the longer pause"
    page.wait_for_timeout(1100)
    assert page.evaluate("window.__narrationSpoken.length") == 2
    second = page.evaluate("() => window.__narrationSpoken[1].text")
    assert second.startswith("Duduk atau berdiri"), second

    # A late callback from an old run must not resume after Stop.
    page.locator("#stopAffirmationVoice").click()
    stopped_count = page.evaluate("window.__narrationSpoken.length")
    page.evaluate("() => window.__narrationSpoken[1].onend()")
    page.wait_for_timeout(1000)
    assert page.evaluate("window.__narrationSpoken.length") == stopped_count
    assert page.evaluate("narrationMusicStop === null")
    assert page.evaluate("window.__narrationCancels") >= 2
    assert not errors, errors
    browser.close()

print("Swara narration regression test: PASS (phrase-paced, soft, cancellable device speech)")
