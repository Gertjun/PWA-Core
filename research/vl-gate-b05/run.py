"""Run against isolated Chromium profiles. No server, credentials or cloud calls."""
import os
import asyncio
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from playwright.async_api import async_playwright

ROOT = dict(id='root', base=None, payload='fixture-0')
OP = dict(id='one', base='root', payload='fixture-1')
OTHER = dict(id='two', base='root', payload='fixture-2')
URL = 'https://b05.invalid/'
SCRIPT = Path(__file__).with_name('probe.js').read_text()


def expect(value, expected):
    if value != expected:
        raise AssertionError((value, expected))


class Fake:
    def __init__(self):
        self.rows = {'root': ROOT}
        self.owner = 'A'
        self.mode = 'ok'
        self.writes = 0

    def request(self, action, owner, item=None):
        if self.mode in ('offline', 'expired'):
            return dict(error=self.mode) if action == 'list' else self.mode
        if action == 'list':
            return dict(owner=self.owner, complete=self.mode != 'partial', rows=list(self.rows.values()))
        expect(action, 'create')
        expect(owner, self.owner)
        self.writes += 1
        if self.mode == 'expire before write':
            return 'expired'
        if self.mode == 'race':
            self.rows['two'] = OTHER
        if self.mode == 'collision':
            self.rows[item['id']] = dict(item, payload='different')
        if item['id'] in self.rows:
            return 'exists'
        self.rows[item['id']] = item
        return 'reply lost' if self.mode == 'drop' else 'created'


def launch(pw, folder, fake):
    ctx = pw.chromium.launch_persistent_context(
        str(folder), executable_path=os.getenv('CHROMIUM_PATH'), service_workers='block')
    ctx.route('**/*', lambda route: route.fulfill(content_type='text/html', body='<title>B05</title>')
              if route.request.url == URL else route.abort())
    page = ctx.pages[0]
    page.goto(URL)
    ctx.set_offline(True)
    page.expose_function('remote', fake.request)
    page.add_script_tag(content=SCRIPT)
    return ctx, page


def run(pw, folder):
    fake = Fake()
    ctx, page = launch(pw, folder / 'A', fake)
    print('Chromium', ctx.browser.version)
    try:
        expect(page.evaluate('syncOne()'), 'recovery required')
        page.evaluate("root => seed('A', root)", ROOT)
        page.evaluate('queue', OP)
        for mode, expected in [('offline', 'offline'), ('expired', 'expired'), ('partial', 'incomplete')]:
            fake.mode = mode
            expect(page.evaluate('syncOne()'), expected)
        fake.mode, fake.owner = 'ok', 'B'
        expect(page.evaluate('syncOne()'), 'wrong account')
        expect(fake.writes, 0)
        fake.owner, fake.mode = 'A', 'expire before write'
        expect(page.evaluate('syncOne()'), 'expired')
        expect(fake.rows, {'root': ROOT})
        fake.mode = 'drop'
        expect(page.evaluate('syncOne()'), 'reply lost')
        expect(page.evaluate('journal()')['pending'], [OP])
        expect(fake.rows, {'root': ROOT, 'one': OP})
        writes = fake.writes
    finally:
        ctx.close()
    ctx, page = launch(pw, folder / 'A', fake)
    try:
        fake.mode = 'ok'
        expect(page.evaluate('journal()')['pending'], [OP])
        expect(page.evaluate('syncOne()'), 'confirmed')
        expect(page.evaluate('syncOne()'), 'idle')
        expect(fake.writes, writes)
        expect(page.evaluate('journal()')['known'], [ROOT, OP])
        page.evaluate('queue', dict(OTHER, base='one'))
        del fake.rows['root']
        expect(page.evaluate('syncOne()'), 'history missing')
        fake.rows.clear()
        expect(page.evaluate('syncOne()'), 'history missing')
        expect(fake.writes, writes)
        print('OK offline, expired, partial, account, lost reply, restart, missing history')
    finally:
        ctx.close()
    for mode, result in [('collision', 'id mismatch'), ('race', 'conflict')]:
        fake = Fake()
        ctx, page = launch(pw, folder / mode, fake)
        try:
            page.evaluate("root => seed('A', root)", ROOT)
            page.evaluate('queue', OP)
            fake.mode = mode
            expect(page.evaluate('syncOne()'), result)
            expect(page.evaluate('journal()')['pending'], [OP])
            if mode == 'race':
                expect(fake.rows, {'root': ROOT, 'one': OP, 'two': OTHER})
            else:
                expect(fake.rows['one']['payload'], 'different')
            print('OK', result, 'pending preserved')
        finally:
            ctx.close()


async def tabs(folder):
    fake = Fake()
    both = asyncio.Event()
    calls = []

    async def remote(action, owner, item=None):
        if action == 'create':
            calls.append(item)
            if len(calls) == 2:
                both.set()
            await asyncio.wait_for(both.wait(), 10)
        return fake.request(action, owner, item)

    async with async_playwright() as pw:
        ctx = await pw.chromium.launch_persistent_context(
            str(folder), executable_path=os.getenv('CHROMIUM_PATH'), service_workers='block')
        try:
            async def intercept(route):
                if route.request.url == URL:
                    await route.fulfill(content_type='text/html', body='<title>B05</title>')
                else:
                    await route.abort()
            await ctx.route('**/*', intercept)
            await ctx.expose_function('remote', remote)
            pages = [ctx.pages[0], await ctx.new_page()]
            for page in pages:
                await page.goto(URL)
                await page.add_script_tag(content=SCRIPT)
            await ctx.set_offline(True)
            await pages[0].evaluate("root => seed('A', root)", ROOT)
            await pages[0].evaluate('queue', OP)
            results = await asyncio.gather(*(page.evaluate('syncOne()') for page in pages))
            expect(sorted(results), ['confirmed', 'local state changed'])
            expect(calls, [OP, OP])
            expect(fake.rows, {'root': ROOT, 'one': OP})
            expect(await pages[1].evaluate('journal()'), dict(owner='A', known=[ROOT, OP], pending=[]))
            print('OK two tabs, two attempts, one object and one local confirmation')
        finally:
            await ctx.close()


if __name__ == '__main__':
    with TemporaryDirectory() as folder, sync_playwright() as pw:
        run(pw, Path(folder))
    with TemporaryDirectory() as folder:
        asyncio.run(tabs(folder))
