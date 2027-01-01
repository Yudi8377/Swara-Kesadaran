#!/usr/bin/env python3
"""Verify the PWA shell loads offline without caching API responses.

Run a local server first:
    BASE_URL=http://127.0.0.1:4000 python3 apps/web/test_offline.py
"""
import os
from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("BASE_URL", "http://127.0.0.1:4000").rstrip("/")

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context(service_workers="allow")
    page = context.new_page()
    page.set_default_timeout(15_000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(BASE_URL + "/", wait_until="networkidle")
    page.evaluate("navigator.serviceWorker.ready")
    page.wait_for_function("!!navigator.serviceWorker.controller")
    # Let the install cache finish before switching the browser context offline.
    page.wait_for_timeout(750)
    context.set_offline(True)
    page.reload(wait_until="domcontentloaded")
    assert page.locator("#view-home.active").count() == 1
    assert page.title()
    api_cached = page.evaluate("""async () => {
      try { await fetch('./api/health', {cache: 'force-cache'}); return true; }
      catch (error) { return false; }
    }""")
    assert api_cached is False, "offline API request unexpectedly succeeded"
    assert not errors, errors
    browser.close()

print("Swara PWA offline test: PASS (shell available; API not served from cache)")
