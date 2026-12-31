"""Exercise the collision and walking code inside the standalone scene."""
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
url = (root / 'Mill 04.html').as_uri() + '?inspect'
route = (root / 'tools' / 'walk.js').read_text(encoding='utf-8')

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel='chrome', headless=True)
    page = browser.new_page(viewport={'width': 560, 'height': 315})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda m: errors.append(m.text[:1000]) if m.type == 'error' else None)
    page.goto(url, timeout=100000)
    page.wait_for_function('window.inspectScene !== undefined', timeout=120000)
    result = page.evaluate(route)
    browser.close()

assert not errors, errors
assert len(result['areas']) == 18, result['areas']
assert result['log'][-1][-1] == 0
for area in result['areas']:
    print(area.replace('\u2013', '-'))
print('Maximum height change per frame:', round(result['peak'], 4), 'm')
print('Returned to the ground floor.')
