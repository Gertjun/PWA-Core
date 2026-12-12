// Test-only browser smoke test. All app and GitHub requests are intercepted.
// No real credentials, remote writes, service workers or authenticators.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE);
const origin = 'http://localhost:4173';
const password = 'Synthetic-password-42!';
const marker = 'Synthetic browser fixture record';
const github = { owner: 'synthetic-owner', repo: 'synthetic-repo', branch: 'main', path: 'vault.json', token: 'synthetic-token' };
const prefix = 'browser-pairing-fixture';
const config = { name: 'Pairing test fixture', version: '0.0.0', storagePrefix: prefix, defaultDataPath: 'vault.json', defaultBranch: 'main', autoLockMinutes: 0, autoBiometricUnlock: false, syncDelaySeconds: 60, minPasswordLength: 12, kdfIterations: 100000 };
const app = `export const app = {
  screens: [{id:'items', label:'Lijst', icon:'list'}], schemaVersion:1,
  initialData:()=>({schema:1,marker:${JSON.stringify(marker)},modifiedAt:1712345678000}),
  getMutationTimestamp:data=>data.modifiedAt,
  migrate:d=>d, merge:(a,b)=>({...b,...a}),
  render(root,ctx){globalThis.fixtureContext=ctx;root.textContent=ctx.data.marker;}
};`;
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : { channel: 'chrome' }) });
let remote = null, sha = 'synthetic-sha-0', offline = false, revision = 0;
let stage = 'startup';
let syncFailure = false;
let syncReads = 0;
const errors = [];
async function makePage({ validator = false, details = false, mergeRestore = false, previewRestore = false, guarded = false } = {}) {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin === origin) {
      const path = url.pathname;
      if (path === '/' || path === '/index.html') return route.fulfill({ contentType:'text/html', body:await readFile('tests/browser-pairing/index.html','utf8') });
      if (path === '/js/config.js') return route.fulfill({ contentType:'text/javascript', body:'export const APP = '+JSON.stringify({ ...config, ...(guarded ? {revisionBoundUpdates:true} : {}), ...(details ? { syncDetails: true } : {}), ...((mergeRestore || previewRestore) ? {restoreMode:'merge'} : {}) })+(validator || mergeRestore || previewRestore || guarded ? '; APP.validatePayload = d => typeof d?.marker === "string" && d.marker.length > 0;' : '')+((mergeRestore || previewRestore) ? '; APP.reconcilePayload=(a,b)=>({...a,marker:[...new Set([a.marker,b.marker])].sort().join(" + ")});' : '')+(previewRestore ? '; APP.summarizeRestore=(a,b,c)=>[{label:"Toegevoegde registraties",value:c.marker===a.marker?0:1}];' : '') });
      if (path === '/js/main.js') return route.fulfill({ contentType:'text/javascript', body:"import { start } from './core/shell.js'; start().catch(e=>{document.body.textContent='Fixture start failed'; throw e;});" });
      if (path === '/js/app.js') return route.fulfill({ contentType:'text/javascript', body:app });
      if (/^\/js\/core\/[a-z0-9-]+\.js$/.test(path) || path === '/css/base.css') {
        return route.fulfill({ contentType:path.endsWith('.css')?'text/css':'text/javascript', body:await readFile(resolve('.'+path),'utf8') });
      }
      return route.fulfill({status:404,body:''});
    }
    if (url.origin === 'https://api.github.com') {
      const headers = {'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,PUT,OPTIONS'};
      const reply = (status, json) => route.fulfill({status,headers,contentType:'application/json',body:JSON.stringify(json)});
      if (request.method()==='OPTIONS') return reply(200,{});
      if (request.headers().authorization !== 'Bearer synthetic-token') return reply(401,{message:'synthetic unauthorized'});
      if (offline) return route.abort('internetdisconnected');
      if (url.pathname === '/repos/synthetic-owner/synthetic-repo') return reply(200,{private:true,default_branch:'main'});
      if (url.pathname !== '/repos/synthetic-owner/synthetic-repo/contents/vault.json') return reply(404,{});
      if (request.method()==='GET') {
        syncReads++;
        if (syncFailure) return reply(503, { message: 'synthetic diagnostic detail' });
        return remote ? reply(200,{sha,encoding:'base64',content:remote}) : reply(404,{});
      }
      if (request.method()==='PUT') {
        remote = request.postDataJSON().content;
        sha = 'synthetic-sha-'+(++revision);
        return reply(200,{content:{sha}});
      }
      return reply(405,{});
    }
    return route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', () => errors.push('page error'));
  page.on('dialog', dialog => { page.lastConfirmation=dialog.message(); return page.cancelConfirmation ? dialog.dismiss() : dialog.accept(); });
  return page;
}
const visible = (page, selector) => page.locator(selector).waitFor({state:'visible',timeout:15000});
async function checkVisualStandard(page) {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(origin);
  await visible(page, '#form-setup-new');
  const measured = await page.evaluate(async () => {
    const { chartCard, contentStatus } = await import('/js/core/ui.js');
    document.body.replaceChildren();
    const chart = chartCard({ title: 'Synthetische grafiek', render(host, { expanded }) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 100 50');
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', expanded ? 'Voorbeeldwaarde 314' : 'Voorbeeldwaarde 159');
      const line = document.createElementNS(svg.namespaceURI, 'path');
      line.setAttribute('d', 'M 5 35 L 35 15 L 60 25 L 95 5');
      line.setAttribute('class', 'pwa-chart-line');
      svg.append(line);
      host.append(svg);
    } });
    const label = document.createElement('label');
    label.className = 'field';
    label.append('Voorbeeldinvoer', document.createElement('input'));
    chart.element.append(label);
    document.body.append(chart.element, contentStatus('error', 'Voorbeeldfout'));
    window.setChartPrivate = chart.setPrivate;
    const element = chart.element;
    const canvas = document.createElement('canvas').getContext('2d');
    function luminance(property) {
      const color = getComputedStyle(element).getPropertyValue(property).trim();
      const probe = document.createElement('span');
      probe.style.color = color || 'black';
      element.append(probe);
      canvas.fillStyle = getComputedStyle(probe).color;
      probe.remove();
      canvas.fillRect(0, 0, 1, 1);
      const channels = [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3).map(n => {
        const c = n / 255;
        return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
      });
      return .2126 * channels[0] + .7152 * channels[1] + .0722 * channels[2];
    }
    function ratio(a, b) {
      const x = luminance(a), y = luminance(b);
      return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
    }
    const result = {};
    for (const theme of ['light', 'dark', 'black', 'navy', 'soft', 'contrast']) {
      document.documentElement.dataset.pwaTheme = theme;
      result[theme] = {
        text: ratio('--text', '--surface'), muted: ratio('--muted', '--surface'),
        accent: ratio('--accent', '--surface'), danger: ratio('--danger', '--surface'),
        ok: ratio('--ok', '--surface'), warn: ratio('--warn', '--surface'),
        border: ratio('--border', '--surface'), button: ratio('--accent-contrast', '--accent')
      };
    }
    document.documentElement.style.fontSize = '200%';
    document.body.style.fontSize = '100%';
    return result;
  });
  for (const [theme, ratios] of Object.entries(measured)) {
    for (const [part, ratio] of Object.entries(ratios)) {
      assert.ok(ratio >= (part === 'border' ? 3 : 4.5), `${theme}/${part}: ${ratio}`);
    }
  }
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  const button = page.getByRole('button', { name: 'Grafiek vergroten' });
  assert.ok((await button.boundingBox()).height >= 44);
  assert.ok((await page.getByRole('textbox', { name: 'Voorbeeldinvoer' }).boundingBox()).height >= 44);
  await button.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Synthetische grafiek' });
  await dialog.waitFor();
  const expandedChart = dialog.getByRole('img', { name: 'Voorbeeldwaarde 314' });
  assert.ok((await expandedChart.boundingBox()).height >= 180);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.ok(await button.evaluate(el => document.activeElement === el));
  await button.click();
  await dialog.waitFor();
  await page.evaluate(() => window.setChartPrivate(true));
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await page.getByRole('img', { name: /Voorbeeldwaarde/, includeHidden: true }).count(), 0);
  assert.equal(await button.isVisible(), false);
  assert.match(await page.getByRole('status').textContent(), /Grafiek verborgen/);
  await page.context().close();
}

try {
  stage='source create';
  const source = await makePage({ details: true });
  await source.goto(origin);
  await visible(source,'#form-setup-new');
  await source.locator('#form-setup-new [name=password]').fill(password);
  await source.locator('#form-setup-new [name=confirm]').fill(password);
  await source.locator('#form-setup-new button[type=submit]').click();
  await visible(source,'#screen-app');
  assert.equal(await source.locator('#app-root').textContent(),marker);
  stage='sync details before setup';
  const trigger = source.locator('#btn-sync');
  const dialog = source.locator('#dlg-core-sync-details');
  const readsWithoutSettings = syncReads;
  await trigger.click();
  await visible(source, '#dlg-core-sync-details');
  assert.match(await dialog.textContent(), /Laatst bevestigdOnbekend/);
  assert.equal(await dialog.locator('time').getAttribute('datetime'), '2024-04-05T19:34:38.000Z');
  assert.equal(syncReads, readsWithoutSettings);
  await source.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await trigger.evaluate((button) => button === document.activeElement), true);
  stage='source configure';
  stage='source open settings';
  await source.locator('[data-screen=settings]').click();
  stage='source open sync page';
  await source.locator('[data-page=sync]').click();
  stage='source connection disclosure';
  // Core opens this disclosure automatically for an unconfigured vault.
  const connection = source.locator('#sync-connection');
  if (!(await connection.evaluate(el => el.open))) await connection.locator('summary').click();
  await visible(source,'#form-github [name=owner]');
  stage='source fill settings';
  for (const [name,value] of Object.entries(github)) await source.locator('#form-github [name='+name+']').fill(value);
  stage='source save and sync';
  await source.locator('#form-github button[type=submit]').click();
  await source.waitForFunction(()=>!document.querySelector('#form-github button[type=submit]').disabled);
  assert.ok(remote,'mock upload expected');
  await source.evaluate(async()=>{await globalThis.fixtureContext.updateAppDeviceSettings(()=>({token:'synthetic-provider-only'}));});
  stage='source QR';
  await source.locator('#btn-pair-out').click();
  await visible(source,'#dlg-pair .pair-qr');
  const code = await source.locator('#dlg-pair textarea').inputValue();
  assert.ok(code.startsWith('PWA-CORE-PAIR-3:'),'v3 expected');
  assert.equal(await source.locator('#dlg-pair #pair-pin-panel').count(),0);
  await source.locator('#dlg-pair button').filter({hasText:'Klaar'}).click();
  const link = await source.evaluate(async code => (await import('/js/core/pairing-ui.js')).pairingLink(code,location.href),code);
  stage='sync details after leaving settings';
  await source.locator('[data-screen=items]').click();
  const afterSetupReads = syncReads;
  await trigger.click();
  await visible(source, '#dlg-core-sync-details');
  assert.equal(syncReads, afterSetupReads);
  assert.equal(await dialog.locator('time').count(), 2);
  const lastConfirmed = await dialog.locator('time').first().getAttribute('datetime');

  stage='sync details failed attempt';
  syncFailure = true;
  const syncAction = dialog.getByRole('button', { name: 'Nu synchroniseren' });
  await syncAction.click();
  await dialog.getByRole('status').filter({ hasText: 'Synchronisatie mislukt' }).waitFor();
  assert.equal(await dialog.locator('time').first().getAttribute('datetime'), lastConfirmed);
  assert.doesNotMatch(await dialog.textContent(), /synthetic diagnostic detail/);

  stage='sync details retry';
  syncFailure = false;
  await syncAction.click();
  await dialog.getByRole('status').filter({ hasText: 'Gesynchroniseerd' }).waitFor();
  stage='sync details offline and online';
  await source.context().setOffline(true);
  await dialog.getByRole('status').filter({ hasText: 'Offline' }).waitFor();
  assert.equal(await syncAction.getAttribute('aria-disabled'), 'true');
  await source.context().setOffline(false);
  await dialog.getByRole('status').filter({ hasText: 'Gesynchroniseerd' }).waitFor();
  await dialog.getByRole('button', { name: 'Sluiten' }).click();
  await dialog.waitFor({ state: 'detached' });

  stage='local settings do not upload';
  const beforeLocalSettings = { reads: syncReads, writes: revision };
  await source.evaluate(async () => {
    const vault = await import('/js/core/vault.js');
    const current = await vault.getDeviceSettings();
    await vault.setDeviceSettings({ ...current, demoPreference: 'local' });
  });
  assert.deepEqual({ reads: syncReads, writes: revision }, beforeLocalSettings);
  stage='target QR';
  const target = await makePage();
  await target.goto(link);
  await visible(target,'#form-setup-link');
  assert.equal(new URL(target.url()).hash,'');
  assert.equal(await target.locator('#form-setup-link [name=pairCode]').inputValue(),code);
  assert.equal(await target.locator('#form-setup-link [name=pairPin]').isVisible(),false);
  assert.equal(await target.locator('#form-setup-link [name=password]').isVisible(),false);
  stage='target offline';
  offline=true;
  await target.locator('#form-setup-link button[type=submit]').click();
  await visible(target,'#setup-error');
  assert.match(await target.locator('#setup-error').textContent(),/Geen verbinding/);
  assert.equal(await target.evaluate(p=>localStorage.getItem(p+':vault')===null,prefix),true);
  stage='target retry';
  offline=false;
  await target.locator('#form-setup-link button[type=submit]').click();
  await visible(target,'#screen-app');
  assert.equal(await target.locator('#app-root').textContent(),marker);
  assert.equal(await target.evaluate(p=>!!localStorage.getItem(p+':pairing:used'),prefix),true);
  assert.equal(await target.evaluate(p=>!localStorage.getItem(p+':device').includes('synthetic-token'),prefix),true);
  assert.deepEqual(await target.evaluate(async()=>globalThis.fixtureContext.getAppDeviceSettings()),{});
  assert.equal(JSON.stringify(remote).includes('synthetic-provider-only'),false);
  stage='legacy cloud button still syncs';
  await target.waitForFunction(() => document.querySelector('#btn-sync').dataset.state === 'ok');
  const legacySyncRequest = target.waitForRequest(request =>
    request.method() === 'GET' && request.url().includes('/contents/vault.json'));
  await target.locator('#btn-sync').click();
  await legacySyncRequest;
  assert.equal(await target.locator('#dlg-core-sync-details').count(), 0);
  stage='password fallback';
  await target.locator('#btn-lock').click();
  await visible(target,'#form-unlock');
  await target.locator('#form-unlock [name=password]').fill(password);
  await target.locator('#form-unlock button[type=submit]').click();
  await visible(target,'#screen-app');
  assert.equal(await target.locator('#app-root').textContent(),marker);
  stage='same-document existing vault guard';
  const currentVault = await target.evaluate(p=>localStorage.getItem(p+':vault'),prefix);
  await target.evaluate(link=>{ location.hash = new URL(link).hash; },link);
  await target.waitForFunction(()=>!location.hash);
  assert.equal(await target.locator('#screen-app').isVisible(),true);
  assert.equal(await target.evaluate(p=>localStorage.getItem(p+':vault'),prefix),currentVault);
  assert.match(await target.locator('#toast').textContent(),/al een kluis/);
  stage='same-document fresh setup';
  const fresh = await makePage();
  await fresh.goto(origin);
  await visible(fresh,'#form-setup-new');
  await fresh.evaluate(link=>{ location.hash = new URL(link).hash; },link);
  await visible(fresh,'#form-setup-link');
  assert.equal(new URL(fresh.url()).hash,'');
  assert.equal(await fresh.locator('#form-setup-link [name=pairCode]').inputValue(),code);
  assert.equal(await fresh.locator('#form-setup-link [name=password]').isVisible(),false);
  stage='existing vault guard snapshot';
  const before = await target.evaluate(p=>localStorage.getItem(p+':vault'),prefix);
  assert.ok(before,'existing encrypted vault expected');
  // A same-document fragment navigation does not run the startup handler.
  // A new tab in the same context models opening the QR link in a fresh document
  // while retaining the existing device's local storage.
  stage='existing vault guard fresh document';
  const existing = await target.context().newPage();
  existing.on('pageerror', () => errors.push('page error'));
  await existing.goto(link);
  await visible(existing,'#form-unlock');
  stage='existing vault guard assertions';
  assert.equal(new URL(existing.url()).hash,'');
  assert.equal(await existing.locator('#form-setup-link').isVisible(),false);
  assert.equal(await existing.evaluate(p=>localStorage.getItem(p+':vault'),prefix),before);
  assert.match(await existing.locator('#toast').textContent(),/al een kluis/);
  stage='invalid local vault recovery';
  const recovery = await makePage({validator:true});
  await recovery.goto(origin);
  await visible(recovery,'#form-setup-new');
  // Create an authentic encrypted legacy envelope using a separate synthetic
  // factory instance without the new opt-in validator.
  const original = await recovery.evaluate(async ({prefix,password})=>{
    const {createVault}=await import('/js/core/vault-factory.js');
    const source=createVault({storagePrefix:prefix+'-legacy',kdfIterations:100000});
    try{
      await source.create(password,{schema:1,marker:42});
      const raw=JSON.stringify(source.getEnvelope());
      localStorage.setItem(prefix+':vault',raw);
      return raw;
    }finally{await source.reset();await source.dispose()}
  },{prefix,password});
  await recovery.reload();
  await visible(recovery,'#form-unlock');
  await recovery.locator('#form-unlock [name=password]').fill(password);
  await recovery.locator('#form-unlock button[type=submit]').click();
  await visible(recovery,'#btn-invalid-payload-export');
  assert.match(await recovery.locator('#lock-error').textContent(),/gegevenscontract/);
  assert.equal(await recovery.locator('#screen-app').isVisible(),false);
  assert.equal(await recovery.evaluate(p=>localStorage.getItem(p+':vault'),prefix),original);
  stage='invalid vault recovery wrong password';
  await recovery.locator('#form-unlock [name=password]').fill('Wrong-synthetic-password');
  await recovery.locator('#btn-invalid-payload-export').click();
  await recovery.waitForFunction(()=>!document.querySelector('#btn-invalid-payload-export').disabled);
  assert.match(await recovery.locator('#lock-error').textContent(),/Onjuist wachtwoord/);
  stage='invalid vault recovery download';
  await recovery.locator('#form-unlock [name=password]').fill(password);
  const downloading=recovery.waitForEvent('download',{timeout:10000});
  await recovery.locator('#btn-invalid-payload-export').click();
  const download=await downloading;
  assert.match(download.suggestedFilename(),/recovery-.*\.json$/);
  const downloaded=JSON.parse(await readFile(await download.path(),'utf8'));
  assert.deepEqual(downloaded,JSON.parse(original));
  assert.equal(await recovery.evaluate(p=>localStorage.getItem(p+':vault'),prefix),original);
  assert.equal(await recovery.locator('#screen-app').isVisible(),false);
  assert.equal(await recovery.evaluate(async()=> (await import('/js/core/vault.js')).isUnlocked()),false);
  await recovery.context().close();
  stage='merge restore browser';
  const restorePage=await makePage({mergeRestore:true});
  await restorePage.goto(origin);
  await visible(restorePage,'#form-setup-new');
  await restorePage.locator('#form-setup-new [name=password]').fill(password);
  await restorePage.locator('#form-setup-new [name=confirm]').fill(password);
  await restorePage.locator('#form-setup-new button[type=submit]').click();
  await visible(restorePage,'#screen-app');
  await restorePage.evaluate(async()=>{await globalThis.fixtureContext.updateAppDeviceSettings(()=>({token:'synthetic-restore-token'}));globalThis.preRestoreSignal=globalThis.fixtureContext.getExternalRequestSignal();if(preRestoreSignal.aborted)throw Error('Signal unavailable');});
  const backupPassword='Synthetic-backup-password-42!';
  const fixture=await restorePage.evaluate(async ({prefix,backupPassword})=>{
    const v=await import('/js/core/vault.js');
    const {createVault}=await import('/js/core/vault-factory.js');
    const source=createVault({storagePrefix:prefix+'-restore-source',kdfIterations:100000});
    try{
      await source.create(backupPassword,{schema:1,marker:'Backup fixture'});
      return {backup:JSON.stringify(source.getEnvelope()),wrapped:JSON.stringify(v.getEnvelope().wrappedKey)};
    }finally{await source.reset();await source.dispose();}
  },{prefix,backupPassword});
  await restorePage.locator('#form-restore [name=file]').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(fixture.backup)});
  await restorePage.locator('#form-restore [name=password]').evaluate((el,pw)=>{el.value=pw;},backupPassword);
  await restorePage.locator('#form-restore').evaluate(el=>el.requestSubmit());
  await restorePage.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Back-up samengevoegd'));
  assert.match(restorePage.lastConfirmation,/samenvoegen.*wachtwoord.*passkey/i);
  assert.equal(await restorePage.evaluate(async()=>JSON.stringify((await import('/js/core/vault.js')).getEnvelope().wrappedKey)),fixture.wrapped);
  assert.equal(await restorePage.evaluate(async()=> (await import('/js/core/vault.js')).getData().marker),'Backup fixture + '+marker);
  assert.equal(await restorePage.evaluate(()=>globalThis.preRestoreSignal.aborted),true);
  assert.equal(await restorePage.evaluate(async()=> (await globalThis.fixtureContext.getAppDeviceSettings()).token),'synthetic-restore-token');
  await restorePage.locator('#btn-lock').click();
  await visible(restorePage,'#form-unlock');
  await restorePage.locator('#form-unlock [name=password]').fill(password);
  await restorePage.locator('#form-unlock button[type=submit]').click();
  await visible(restorePage,'#screen-app');
  await restorePage.context().close();
  console.log('PASS: merge restore browser confirmation, retained password and combined data');
  stage='restore preview browser';
  const previewPage=await makePage({previewRestore:true});
  await previewPage.goto(origin);
  await visible(previewPage,'#form-setup-new');
  await previewPage.locator('#form-setup-new [name=password]').fill(password);
  await previewPage.locator('#form-setup-new [name=confirm]').fill(password);
  await previewPage.locator('#form-setup-new button[type=submit]').click();
  await visible(previewPage,'#screen-app');
  await previewPage.evaluate(async()=>{await globalThis.fixtureContext.updateAppDeviceSettings(()=>({token:'synthetic-preview-token'}));globalThis.previewSignal=globalThis.fixtureContext.getExternalRequestSignal();if(previewSignal.aborted)throw Error('Signal unavailable');});
  const previewFixture=await previewPage.evaluate(async ({prefix,backupPassword})=>{
    const v=await import('/js/core/vault.js');
    const {createVault}=await import('/js/core/vault-factory.js');
    const source=createVault({storagePrefix:prefix+'-preview-source',kdfIterations:100000});
    try{
      await source.create(backupPassword,{schema:1,marker:'Backup fixture'});
      return {backup:JSON.stringify(source.getEnvelope()),wrapped:JSON.stringify(v.getEnvelope().wrappedKey)};
    }finally{await source.reset();await source.dispose();}
  },{prefix,backupPassword});
  await previewPage.locator('#form-restore [name=file]').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(previewFixture.backup)});
  await previewPage.locator('#form-restore [name=password]').evaluate((el,pw)=>{el.value=pw;},backupPassword);
  const bytesBefore=await previewPage.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
  const readsBefore=syncReads;
  const remoteRevisionBefore=revision;
  previewPage.cancelConfirmation=true;
  await previewPage.locator('#form-restore').evaluate(el=>el.requestSubmit());
  await previewPage.waitForFunction(()=>!document.querySelector('#form-restore button[type=submit]').disabled);
  assert.match(previewPage.lastConfirmation,/Toegevoegde registraties: 1/);
  assert.match(previewPage.lastConfirmation,/lokale kluis en back-up/);
  assert.equal(await previewPage.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),bytesBefore);
  assert.equal(await previewPage.evaluate(()=>globalThis.previewSignal.aborted),true);
  assert.equal(await previewPage.evaluate(async()=> (await globalThis.fixtureContext.getAppDeviceSettings()).token),'synthetic-preview-token');
  assert.equal(syncReads,readsBefore);assert.equal(revision,remoteRevisionBefore);
  assert.equal(await previewPage.evaluate(async()=> (await import('/js/core/vault.js')).getData().marker),marker);
  previewPage.cancelConfirmation=false;
  await previewPage.locator('#form-restore').evaluate(el=>el.requestSubmit());
  await previewPage.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Back-up samengevoegd'));
  assert.match(previewPage.lastConfirmation,/Toegevoegde registraties: 1/);
  assert.equal(await previewPage.evaluate(async()=>JSON.stringify((await import('/js/core/vault.js')).getEnvelope().wrappedKey)),previewFixture.wrapped);
  assert.equal(await previewPage.evaluate(async()=> (await import('/js/core/vault.js')).getData().marker),'Backup fixture + '+marker);
  assert.equal(await previewPage.evaluate(async()=> (await globalThis.fixtureContext.getAppDeviceSettings()).token),'synthetic-preview-token');
  await previewPage.locator('#btn-lock').click();
  await visible(previewPage,'#form-unlock');
  await previewPage.locator('#form-unlock [name=password]').fill(password);
  await previewPage.locator('#form-unlock button[type=submit]').click();
  await visible(previewPage,'#screen-app');
  await previewPage.context().close();
  console.log('PASS: opt-in restore preview cancel without writes, confirm exact union, password retained');
  stage='app-specific settings and external session';
  const secured=await makePage({mergeRestore:true});
  await secured.goto(origin);await visible(secured,'#form-setup-new');
  await secured.locator('#form-setup-new [name=password]').fill(password);
  await secured.locator('#form-setup-new [name=confirm]').fill(password);
  await secured.locator('#form-setup-new button[type=submit]').click();await visible(secured,'#screen-app');
  await secured.evaluate(async()=>{
    const ctx=globalThis.fixtureContext;
    await ctx.updateAppDeviceSettings(()=>({token:'synthetic-provider-only'}));
    await Promise.all([ctx.updateAppDeviceSettings(s=>({...s,region:'NL'})),ctx.updateAppDeviceSettings(s=>({...s,enabled:true}))]);
    const old=await ctx.getDeviceSettings();
    await ctx.updateAppDeviceSettings(s=>({...s,region:'BE'}));
    await ctx.setDeviceSettings({...old,autoLockMinutes:10});
    const result=await ctx.getAppDeviceSettings();
    if(result.region!=='BE'||!result.enabled||result.token!=='synthetic-provider-only')throw Error('Namespace lost');
    globalThis.oldSignal=ctx.getExternalRequestSignal();
    if(oldSignal.aborted)throw Error('Expected active signal');
    window.dispatchEvent(new Event('pagehide'));
    if(!oldSignal.aborted||!ctx.getExternalRequestSignal().aborted)throw Error('Pagehide not aborted');
    window.dispatchEvent(new Event('pageshow'));
    globalThis.nextSignal=ctx.getExternalRequestSignal();
    if(nextSignal.aborted||nextSignal===oldSignal)throw Error('Expected new signal');
  });
  await secured.locator('#auto-lock').evaluate(el=>{el.value='5';el.dispatchEvent(new Event('change'));});
  await secured.waitForFunction(async()=> (await (await import('/js/core/vault.js')).getDeviceSettings()).autoLockMinutes===5);
  assert.equal(await secured.evaluate(async()=> (await globalThis.fixtureContext.getAppDeviceSettings()).token),'synthetic-provider-only');
  await secured.locator('#btn-lock').click();await visible(secured,'#form-unlock');
  assert.equal(await secured.evaluate(()=>globalThis.nextSignal.aborted),true);
  await secured.waitForFunction(async()=> !(await import('/js/core/vault.js')).isUnlocked());
  await secured.locator('#form-unlock [name=password]').fill(password);
  await secured.locator('#form-unlock button[type=submit]').click();await visible(secured,'#screen-app');
  assert.equal(await secured.evaluate(async()=> (await globalThis.fixtureContext.getAppDeviceSettings()).region),'BE');
  assert.equal(await secured.evaluate(()=>globalThis.fixtureContext.getExternalRequestSignal().aborted),false);
  await secured.evaluate(()=>{
    const ctx=globalThis.fixtureContext,signal=ctx.getExternalRequestSignal();
    if(signal.aborted)throw Error('Expected available signal');
    Object.defineProperty(document,'hidden',{value:true,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
    if(!signal.aborted||!ctx.getExternalRequestSignal().aborted||document.querySelector('#privacy-cover').hidden)throw Error('Privacy not aborted');
    Object.defineProperty(document,'hidden',{value:false,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
    globalThis.conflictSignal=ctx.getExternalRequestSignal();
    if(conflictSignal.aborted||conflictSignal===signal)throw Error('Expected new signal after privacy');
    delete document.hidden;
  });
  const externalTab=await secured.context().newPage();
  await externalTab.goto(origin);await visible(externalTab,'#form-unlock');
  await secured.bringToFront();
  await secured.waitForFunction(()=>!document.hidden&&document.querySelector('#privacy-cover').hidden);
  await secured.evaluate(()=>{globalThis.conflictSignal=globalThis.fixtureContext.getExternalRequestSignal();if(conflictSignal.aborted)throw Error('Signal unavailable');});
  await externalTab.evaluate(p=>localStorage.setItem(p+':device','{"fixture":"external encrypted record"}'),prefix);
  await secured.waitForFunction(()=>globalThis.conflictSignal.aborted);
  await visible(secured,'#btn-storage-conflict-export');
  assert.equal(await secured.evaluate(()=>globalThis.fixtureContext.getExternalRequestSignal().aborted),true);
  assert.equal(await secured.evaluate(async()=>{try{await globalThis.fixtureContext.getAppDeviceSettings();return false;}catch{return true;}}),true);
  await secured.context().close();
  console.log('PASS: app namespace survives Core writes and merge restore, absent from pairing, external signals abort on pagehide, lock, privacy and storage conflict');
  stage='revision-bound app mutation race';
  const guarded=await makePage({mergeRestore:true,guarded:true});
  await guarded.goto(origin);await visible(guarded,'#form-setup-new');
  await guarded.locator('#form-setup-new [name=password]').fill(password);
  await guarded.locator('#form-setup-new [name=confirm]').fill(password);
  await guarded.locator('#form-setup-new button[type=submit]').click();await visible(guarded,'#screen-app');
  const race=await guarded.evaluate(async()=>{
    const ctx=globalThis.fixtureContext,v=await import('/js/core/vault.js');
    let release,started,invocations=0;
    const ready=new Promise(r=>started=r),gate=new Promise(r=>release=r);
    const pending=ctx.update(async draft=>{invocations++;started();await gate;draft.marker='Stale local snapshot';}).then(()=> 'unexpected success',e=>e.name);
    await ready;
    const plan=v.planValidatedSync({remoteData:{schema:1,marker:'Received while mutator awaits'},remoteSha:'synthetic-guard-race',merge:(a,b)=>({...a,marker:b.marker}),migrate:d=>d,expectedRevision:v.getRevision()});
    if(!await v.commitValidatedSync(plan,v.getEnvelope(),'synthetic-guard-race'))throw Error('Sync commit rejected');
    const before=JSON.stringify(Object.entries(localStorage).sort()),revision=v.getRevision(),expected=v.getData().marker;
    release();const outcome=await pending;
    const unchanged=before===JSON.stringify(Object.entries(localStorage).sort())&&v.getRevision()===revision&&v.getData().marker===expected;
    await ctx.update(d=>{d.marker+=' / fresh';});
    return {outcome,unchanged,invocations,expected,final:v.getData().marker};
  });
  assert.equal(race.outcome,'StaleDataUpdateError');assert.equal(race.unchanged,true);assert.equal(race.invocations,1);
  assert.equal(race.expected,'Received while mutator awaits');assert.equal(race.final,'Received while mutator awaits / fresh');
  await guarded.context().close();
  console.log('PASS: revision-bound shell rejects stale async mutator after sync, no writes or automatic retry, fresh mutation succeeds');
  stage='D33 startup boundary before legacy import';
  // Run the real public shell entry with an explicit unsupported/invalid selection.
  // The legacy module and app module must never even be requested.
  for(const [selection,expected] of [['indexedDB','De IndexedDB-schil is nog niet beschikbaar.'],['invalid','Ongeldige kluisopslagconfiguratie.'],[null,'Ongeldige kluisopslagconfiguratie.']]){
    const ctx=await browser.newContext({serviceWorkers:'block'}),requests=[];
    try{
      await ctx.addInitScript(()=>{
        globalThis.startupEffects=[];
        for(const [proto,names] of [[Storage.prototype,['getItem','setItem','removeItem','clear']],[IDBFactory.prototype,['open','deleteDatabase']]])for(const name of names){
          const original=proto[name];proto[name]=function(...args){globalThis.startupEffects.push(name);return original.apply(this,args);};
        }
        const original=LockManager.prototype.request;LockManager.prototype.request=function(...args){globalThis.startupEffects.push('lock');return original.apply(this,args);};
      });
      await ctx.route('**/*',async route=>{
        const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();requests.push(u.pathname);
        if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><main id="screen-app" hidden></main><script type="module" src="/js/main.js"></script>'});
        if(u.pathname==='/js/config.js')return route.fulfill({contentType:'text/javascript',body:'export const APP='+JSON.stringify({...config,vaultStorageBackend:selection})});
        if(u.pathname==='/js/main.js')return route.fulfill({contentType:'text/javascript',body:"import { start } from './core/shell.js'; const a=start(),b=start(); globalThis.sameStart=a===b; a.then(()=>globalThis.entryResult='unexpected success',e=>globalThis.entryResult=e.message);"});
        if(u.pathname==='/js/core/shell.js')return route.fulfill({contentType:'text/javascript',body:await readFile('js/core/shell.js','utf8')});
        return route.fulfill({status:404,body:''});
      });
      const page=await ctx.newPage();await page.goto(origin);await page.waitForFunction(()=>typeof globalThis.entryResult==='string');
      const result=await page.evaluate(()=>({message:globalThis.entryResult,sameStart:globalThis.sameStart,effects:globalThis.startupEffects,hidden:document.querySelector('#screen-app').hidden}));
      assert.deepEqual(result,{message:expected,sameStart:true,effects:[],hidden:true});
      assert.deepEqual(requests.filter(p=>p.startsWith('/js/')).sort(),['/js/config.js','/js/core/shell.js','/js/main.js']);
    }finally{await ctx.close();}
  }
  console.log('PASS: D33 startup rejects unavailable/invalid route before legacy import, storage or lock; no fallback');
  stage='grafische standaard en toegankelijkheid';
  await checkVisualStandard(await makePage());
  assert.equal(errors.length,0,'unexpected browser error');
  console.log('PASS: synthetische browsertest voor synchronisatiedetails, fout en retry, offline, oude sync-knop, QR, wachtwoord, versleuteld herstel en grafische standaard');
} catch (error) {
  // Avoid dumping locator values, links, or secret material in CI logs.
  console.error('Browser pairing smoke test failed at stage:',stage,'(',error.name,')');
  process.exitCode=1;
} finally {
  await browser.close();
}
