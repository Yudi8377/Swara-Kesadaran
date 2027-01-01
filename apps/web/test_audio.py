#!/usr/bin/env python3
"""Render the original music and binaural layers without producing audio output.

Run a local server first:
    BASE_URL=http://127.0.0.1:4002 python3 apps/web/test_audio.py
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

    # OfflineAudioContext renders the actual melody and stereo binaural graph.
    # No speakers, network audio, or external media are involved.
    rendered = page.evaluate("""async () => {
      const previous = audioContext;
      const offline = new OfflineAudioContext(2, 44100 * 2, 44100);
      let stopMelody = () => {};
      let stopBinaural = () => {};
      try {
        audioContext = offline;
        stopMelody = startMelody('relaksasi', offline.destination, 'original', 1);
        stopBinaural = startBinaural('relaksasi', offline.destination, 1);
        const buffer = await offline.startRendering();
        const left = buffer.getChannelData(0);
        const right = buffer.getChannelData(1);
        let leftPower = 0, rightPower = 0, difference = 0;
        for (let i = 0; i < left.length; i += 1) {
          leftPower += left[i] * left[i];
          rightPower += right[i] * right[i];
          difference += (left[i] - right[i]) ** 2;
        }
        return {
          leftRms: Math.sqrt(leftPower / left.length),
          rightRms: Math.sqrt(rightPower / right.length),
          stereoDifference: Math.sqrt(difference / left.length),
        };
      } finally {
        stopMelody(); stopBinaural(); audioContext = previous;
      }
    }""")
    assert rendered["leftRms"] > 0.0001 and rendered["rightRms"] > 0.0001, rendered
    assert rendered["stereoDifference"] > 0.000001, rendered

    kinds = page.evaluate("""() => ({
      health: musicKindForAffirmation('Kesehatan'),
      finance: musicKindForAffirmation('Keuangan'),
      relationships: musicKindForAffirmation('Relasi'),
    })""")
    assert kinds == {"health": "istirahat", "finance": "fokus", "relationships": "relaksasi"}, kinds
    assert not errors, errors
    browser.close()

print("Swara audio render test: PASS (non-silent original music + stereo binaural)")
