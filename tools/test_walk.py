"""Exercise the collision and walking code inside the standalone scene."""
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
url = (root / 'Mill 04.html').as_uri() + '?inspect'
route = (root / 'tools' / 'walk.js').read_text(encoding='utf-8')


def check_steering(page):
    def step(frames=15):
        return page.evaluate("n=>window.walkTest('KeyX',n)", frames)

    initial = step()
    page.mouse.move(280, 150)
    assert step()['yaw'] == initial['yaw']
    page.evaluate("window.inspectScene({x:-12,z:-3,yaw:0,pitch:0})")
    page.locator('#run').click()
    assert page.locator('#run').get_attribute('aria-pressed') == 'true'
    assert not page.evaluate('!!document.pointerLockElement')
    page.mouse.move(280, 157)
    page.keyboard.down('w')
    forward = step(12)
    assert abs(forward['x']+12) < .01 and forward['z'] < -3.5, forward
    page.mouse.move(400, 157, steps=3)
    right = step(12)
    assert right['yaw'] < -.6 and right['x'] > forward['x']+.38, right
    page.mouse.move(160, 157, steps=4)
    left = step(12)
    assert left['yaw'] > .6 and left['x'] < right['x']-.24, left
    page.keyboard.up('w')
    page.mouse.move(559, 150)
    edge = step(20)
    assert step(15)['yaw'] < edge['yaw']-.35
    page.mouse.click(559, 150)
    stopped = step()
    page.mouse.move(280, 150)
    assert step()['yaw'] == stopped['yaw']
    page.keyboard.press('r')
    page.mouse.click(280, 150)
    page.keyboard.down('Shift')
    page.mouse.move(340, 162)
    assert step()['yaw'] < stopped['yaw']-.3
    assert not page.evaluate('!!document.pointerLockElement')
    page.keyboard.up('Shift')
    page.keyboard.press('Escape')
    paused = step()
    page.mouse.move(390, 150)
    assert step()['yaw'] == paused['yaw']
    # Move sideways directly from the button, without first visiting the center.
    button = page.locator('#run').bounding_box()
    page.locator('#run').click()
    page.mouse.move(345, button['y'] + button['height']/2, steps=4)
    assert step()['yaw'] > paused['yaw']+.4
    page.keyboard.press('r')
    page.keyboard.press('Escape')
    page.evaluate('s=>window.inspectScene(s)', initial)
    print('Mouse steering, running turns, edge turns and release passed.')


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel='chrome', headless=True)
    page = browser.new_page(viewport={'width': 560, 'height': 315})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda m: errors.append(m.text[:1000]) if m.type == 'error' else None)
    page.goto(url, timeout=100000)
    page.wait_for_function('window.inspectScene !== undefined', timeout=120000)
    check_steering(page)
    result = page.evaluate(route)
    page.evaluate("window.inspectScene({x:-4.45,z:-6.80,yaw:-1.212,pitch:.031,feet:0})")
    page.keyboard.press('r')
    sprint = page.evaluate(route)
    browser.close()

assert not errors, errors
for trip in (result, sprint):
    assert len(trip['areas']) == 18, trip['areas']
    assert trip['log'][-1][-1] == 0
for area in result['areas']:
    print(area.replace('\u2013', '-'))
print('Maximum height change per frame (walk, run):', round(result['peak'], 4), round(sprint['peak'], 4), 'm')
print('Returned to the ground floor.')
