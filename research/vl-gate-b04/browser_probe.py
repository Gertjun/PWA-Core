"""Browser bridge to the in-process model. No HTTP server or external requests."""
from pathlib import Path
from tempfile import TemporaryDirectory
import os
from playwright.sync_api import sync_playwright
from model import Lab, Blocked


def check(value, expected):
    if value != expected:
        raise AssertionError((value, expected))


def run(browser, lab):
    def read(device):
        try:
            revision, payload = lab.read(device)
            return [revision, payload.decode()]
        except Blocked as error:
            return str(error)

    def profile(device):
        context = browser.new_context(service_workers='block', offline=True)
        context.route('**/*', lambda route: route.abort())
        page = context.new_page()
        page.expose_function('readFixture', lambda: read(device))
        return page

    a, b = profile('A'), profile('B')
    backup = lab.nas.read_bytes()
    check(b.evaluate('async () => window.cached = await readFixture()'), [0, 'fixture-0'])
    lab.write('A', 0, 'op', b'fixture-1')
    lab.revoke('B')
    lab.nas.write_bytes(backup)
    check(b.evaluate('readFixture()'), 'denied')
    check(b.evaluate('window.cached'), [0, 'fixture-0'])
    check(a.evaluate('readFixture()'), 'quarantine')
    lab.nas.unlink()
    check(a.evaluate('readFixture()'), 'offline')
    check(profile('new').evaluate('readFixture()'), 'denied')
    lab.recover('A', b'fixture-1')
    check(a.evaluate('readFixture()'), [1, 'fixture-1'])
    check(b.evaluate('readFixture()'), 'denied')
    print('Browser bridge OK. Previously cached fixture remains visible on B.')


if __name__ == '__main__':
    with TemporaryDirectory() as folder, sync_playwright() as pw:
        lab = Lab(Path(folder))
        lab.provision()
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
        try:
            print('Chromium', browser.version)
            run(browser, lab)
        finally:
            browser.close()
