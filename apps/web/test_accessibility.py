#!/usr/bin/env python3
"""Targeted keyboard, semantics, and responsive accessibility checks.

This is a regression check, not a claim of full WCAG certification.
Run a local server first:
    BASE_URL=http://127.0.0.1:4000 python3 apps/web/test_accessibility.py
"""
import os
from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("BASE_URL", "http://127.0.0.1:4000").rstrip("/")

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context(service_workers="block", viewport={"width": 1280, "height": 900})
    page = context.new_page()
    page.set_default_timeout(10_000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(BASE_URL + "/", wait_until="networkidle")

    semantics = page.evaluate("""() => ({
      lang: document.documentElement.lang,
      title: document.title,
      main: document.querySelectorAll('main').length,
      navLabels: [...document.querySelectorAll('nav')].map(n => n.getAttribute('aria-label')),
      skipTarget: document.querySelector('.skip-link')?.getAttribute('href'),
      positiveTabIndexes: [...document.querySelectorAll('[tabindex]')].filter(e => Number(e.getAttribute('tabindex')) > 0).length,
      unnamedFields: [...document.querySelectorAll('input, select, textarea')].filter(e => {
        if (!e.getClientRects().length || e.closest('[hidden]')) return false;
        const labels = [...(e.labels || [])].map(l => l.textContent.trim()).join(' ');
        return !(labels || e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.getAttribute('title'));
      }).map(e => e.id || e.name || e.type),
      unnamedButtons: [...document.querySelectorAll('button')].filter(e => e.getClientRects().length && !e.closest('[hidden]') && !(e.textContent.trim() || e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.getAttribute('title'))).map(e => e.id || e.textContent),
      dialogs: [...document.querySelectorAll('[role=dialog]')].map(d => ({modal: d.getAttribute('aria-modal'), label: d.getAttribute('aria-labelledby')})),
      imagesWithoutAlt: [...document.querySelectorAll('img')].filter(i => !i.hasAttribute('alt')).length,
    })""")
    assert semantics["lang"] == "id", semantics
    assert semantics["title"], semantics
    assert semantics["main"] == 1, semantics
    assert all(semantics["navLabels"]), semantics
    assert semantics["skipTarget"] == "#mainContent", semantics
    assert semantics["positiveTabIndexes"] == 0, semantics
    assert not semantics["unnamedFields"], semantics
    assert not semantics["unnamedButtons"], semantics
    assert all(d["modal"] == "true" and d["label"] for d in semantics["dialogs"]), semantics
    assert semantics["imagesWithoutAlt"] == 0, semantics

    # A keyboard user must be able to open, dismiss, and return focus from a modal.
    trigger = page.locator('#view-home [data-open-ritual]').first
    trigger.focus()
    trigger.press("Enter")
    assert page.locator("#ritualModal").is_visible()
    assert page.evaluate("document.activeElement.id") == "closeRitual"
    # Tab and Shift+Tab should stay within the open dialog.
    for _ in range(12):
        page.keyboard.press("Tab")
        assert page.evaluate("document.querySelector('#ritualModal').contains(document.activeElement)"), "focus escaped ritual dialog"
    page.keyboard.press("Escape")
    assert page.locator("#ritualModal").is_hidden()
    assert page.evaluate("document.activeElement === document.querySelector('#view-home [data-open-ritual]')"), "focus was not restored"

    # Check every mobile destination for labels, navigation state, and overflow.
    page.set_viewport_size({"width": 390, "height": 844})
    for view in ("home", "sessions", "affirmations", "literasi", "journal", "companion", "privacy"):
        page.locator(f'.mobile-nav [data-view="{view}"]').click()
        page.wait_for_timeout(50)
        assert page.locator(f"#view-{view}").is_visible(), view
        widths = page.evaluate("({scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth})")
        assert widths["scroll"] <= widths["client"] + 1, (view, widths)
        current = page.evaluate("[...document.querySelectorAll('.mobile-nav [aria-current=page]')].map(e => e.dataset.view)")
        assert current == [view], (view, current)
        unnamed = page.evaluate("""() => [...document.querySelectorAll('input, select, textarea')].filter(e => {
          if (!e.getClientRects().length || e.closest('[hidden]')) return false;
          const labels = [...(e.labels || [])].map(l => l.textContent.trim()).join(' ');
          return !(labels || e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.getAttribute('title'));
        }).map(e => e.id || e.name || e.type)""")
        assert not unnamed, (view, unnamed)

    assert not errors, errors
    browser.close()

print("Swara accessibility regression test: PASS (targeted checks; not full WCAG certification)")
