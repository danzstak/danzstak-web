const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const widths = [320, 360, 375, 390, 414, 430, 768, 1024, 1366];
const baseUrl = String(process.env.DANZSTAK_BASE_URL || process.env.DANZSTAK_LOCAL_URL || 'http://127.0.0.1:8016').replace(/\/$/, '');
const captureDir = process.env.DANZSTAK_CAPTURE_DIR ? path.resolve(process.env.DANZSTAK_CAPTURE_DIR) : '';

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const width of widths) {
      const context = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 900 }, serviceWorkers: 'block' });
      const page = await context.newPage();
      page.setDefaultTimeout(8000);
      page.on('pageerror', error => console.error(`Page error at ${width}px: ${error.message}`));
      let checkoutRequested = false, entitled = false, serverAccepts = false, registerBody = null;
      await page.route('https://checkout.stripe.com/**', route => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Stripe Test Checkout</title><h1>Test checkout</h1>' }));
      await page.route('https://api.danzstak.com/**', async route => {
        const request = route.request(), url = new URL(request.url()), apiPath = url.pathname;
        const json = body => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
        if (apiPath === '/auth/session') return json({ authenticated: true, user: { email: 'ds-owner@danzstak.test', sub: '33333333-3333-4333-8333-333333333333' } });
        if (apiPath === '/profiles') return json({ profile: { name: 'Night Shift', handle: 'nightshift', isOwner: true } });
        if (apiPath === '/phone-verification') return json({ configured: true, state: 'verified', verified: true, maskedNumber: '•••• 1613', providerAvailable: true, deviceOtpRequired: true });
        if (apiPath === '/calls/devices/challenge') return json({ challengeId: '22222222-2222-4222-8222-222222222222', challenge: 'c'.repeat(43) });
        if (apiPath === '/calls/devices/register') { registerBody = request.postDataJSON(); return json({ deviceId: '11111111-1111-4111-8111-111111111111', deviceToken: 't'.repeat(43), accountTag: '' }); }
        if (apiPath === '/calls/devices') return json({ dsNumberCalls: serverAccepts, currentDeviceRegistered: Boolean(registerBody) || !serverAccepts, devices: [{ deviceId: '11111111-1111-4111-8111-111111111111', name: 'Test phone', allowCalls: true, registeredAt: '2026-11-11T12:00:00.000Z', lastUsedAt: '2026-11-11T12:00:00.000Z', thisDevice: true }] });
        if (apiPath === '/sync-network-number/entitlement') return json({ entitled, status: entitled ? 'active' : 'not_purchased', alias: entitled ? 'DS-454-1234' : '', network: 'sync_only', carrierNumber: false, receivesSms: false, emergencyCalling: false, deviceOtpRequired: true, checkoutAvailable: true, unitAmountCents: 300, currency: 'usd', testMode: true });
        if (apiPath === '/sync-network-number/checkout') {
          checkoutRequested = true;
          return json({ checkoutUrl: 'https://checkout.stripe.com/c/pay/cs_test_dsvisual', unitAmountCents: 300, currency: 'usd', testMode: true });
        }
        if (apiPath === '/conversations') return json({ conversations: [] });
        if (apiPath === '/friends') return json({ friends: [] });
        if (apiPath === '/calls/directory') return json({ users: [] });
        if (apiPath === '/calls/inbox') return json({ events: [] });
        return json({});
      });

      await page.goto(`${baseUrl}/messages.html`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => typeof window.danzstakOpenCallingDevices === 'function');
      await page.evaluate(() => window.danzstakOpenCallingDevices());
      const dialog = page.locator('#callingDevicesDialog');
      await dialog.waitFor({ state: 'visible' });
      // Owner 2026-12-22: a device that isn't registered (never verified, or revoked) is offered a DS number here.
      // This browser holds no device credential, so it is not registered. The card is hidden on a registered device
      // (browser-checks/sync-call-blockers.cjs).
      await page.locator('#buySyncNetworkNumber').waitFor({ state: 'visible' });
      const offer = await page.evaluate(() => ({ text: document.querySelector('.sync-network-number').innerText, header: document.querySelector('#syncOwnNumber').checkVisibility() }));
      assert.match(offer.text, /\$4\.18 incl\. fees/, `the DS number card shows the all-in price at ${width}px`);
      assert.match(offer.text, /Test Mode/i, `the DS number card says Test Mode in test mode at ${width}px`);
      assert.match(offer.text, /calls still need a text code/, `the DS number card says calls still need a text code at ${width}px`);
      assert.equal(offer.header, false, `SYNC's header shows no DS number before one is bought at ${width}px`);
      const geometry = await page.evaluate(() => {
        const dialog = document.querySelector('#callingDevicesDialog').getBoundingClientRect();
        return { left: dialog.left, right: dialog.right, bottom: dialog.bottom, viewportWidth: innerWidth, viewportHeight: innerHeight, scrollWidth: document.documentElement.scrollWidth };
      });
      assert.ok(geometry.left >= 0 && geometry.right <= geometry.viewportWidth, `device dialog overflows horizontally at ${width}px: ${JSON.stringify(geometry)}`);
      assert.ok(geometry.bottom <= geometry.viewportHeight, `device dialog overflows vertically at ${width}px: ${JSON.stringify(geometry)}`);
      assert.equal(geometry.scrollWidth, width, `device dialog causes page overflow at ${width}px`);
      if (captureDir && [390, 1366].includes(width)) {
        fs.mkdirSync(captureDir, { recursive: true });
        await page.screenshot({ path: path.join(captureDir, `sync-network-number-${width}.png`) });
      }
      assert.equal(checkoutRequested, false, `a DS number checkout was requested without a tap at ${width}px`);
      entitled = true;
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => document.querySelector('#syncOwnNumber')?.checkVisibility());
      const own = await page.evaluate(() => { const box = document.querySelector('#syncOwnNumber').getBoundingClientRect(); return { text: document.querySelector('#syncOwnNumber').textContent, left: box.left, right: box.right, page: document.documentElement.scrollWidth }; });
      assert.equal(own.text, 'DS-454-1234', `SYNC's header shows the member's own DS number at ${width}px`);
      assert.ok(own.left >= 0 && own.right <= width && own.page === width, `the DS number fits SYNC's header at ${width}px`);
      if (captureDir && [390, 1366].includes(width)) await page.screenshot({ path: path.join(captureDir, `sync-own-number-${width}.png`) });
      // The call service accepts DS numbers: one tap turns on calls, with no phone number asked or sent.
      serverAccepts = true;
      const fitsOne = async selector => assert.ok(await page.locator(selector).evaluate(node => { const r = node.getBoundingClientRect(); return r.height >= 44 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && node.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }), `${selector} is on screen, 44px and tappable without scrolling at ${width}px`);
      await page.goto(`${baseUrl}/messages.html`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.danzstakDsNumberReady?.() === true);
      // SYNC's own line turns calls on right there.
      const line = page.locator('.call-alerts-prompt[data-reason="unregistered"] .primary');
      await line.waitFor({ state: 'visible' }); assert.equal((await line.innerText()).trim(), 'Turn on calls');
      if (captureDir && width === 390) await page.screenshot({ path: path.join(captureDir, 'ds-line-390.png') });
      // The card: the number and one button; the text code is one tap away.
      await page.evaluate(() => window.danzstakOpenCallingDevices());
      const use = page.locator('#useSyncNetworkNumber'); await use.waitFor({ state: 'visible' });
      assert.equal((await page.locator('#syncNetworkNumberTitle').innerText()).trim(), 'DS-454-1234');
      assert.equal((await page.locator('#callingDevicesTitle').innerText()).trim(), 'Turn on calls');
      assert.match(await page.locator('#syncNetworkNumberCalls').innerText(), /with no text code/);
      assert.equal(await page.locator('#syncPhoneNumber').isVisible(), false, `the phone form waits at ${width}px`);
      assert.equal(await page.locator('#buySyncNetworkNumber').isVisible(), false, `an owned number isn't sold again at ${width}px`);
      await fitsOne('#useSyncNetworkNumber'); await fitsOne('#useTextCode');
      if (captureDir && width === 390) await page.screenshot({ path: path.join(captureDir, 'ds-turn-on-calls-390.png') });
      await page.locator('#useTextCode').click();
      assert.equal(await page.locator('#callingDevicesTitle').innerText(), 'Verify this device by SMS');
      assert.equal(await page.locator('.sync-phone-verification').isVisible(), true, `the text code is still there at ${width}px`);
      assert.equal(registerBody, null, 'nothing registers without a tap');
      await page.locator('#closeCallingDevices').click();
      await line.click();
      await page.waitForFunction(() => document.body.classList.contains('sync-device-registered'));
      assert.equal(registerBody.method, 'ds_number');
      // Owner 2026-12-22: "It should come back from stripe ready to use": no tap at all after paying.
      registerBody = null; await context.clearCookies(); await page.evaluate(() => new Promise(done => { const r = indexedDB.open('danzstak-call-device'); r.onsuccess = () => { const tx = r.result.transaction('credentials', 'readwrite'); tx.objectStore('credentials').clear(); tx.oncomplete = () => { r.result.close(); done(); }; }; }));
      await page.goto(`${baseUrl}/messages.html?sync-number=payment-success`, { waitUntil: 'domcontentloaded' });
      const note = page.locator('.ds-number-ready'); await note.waitFor({ state: 'visible' });
      assert.equal(await note.innerText(), 'DS-454-1234 is ready. Calls are on.');
      assert.equal(registerBody.method, 'ds_number'); assert.equal(await dialog.isVisible(), false);
      assert.equal(await page.evaluate(() => document.body.classList.contains('sync-device-registered')), true);
      assert.doesNotMatch(page.url(), /sync-number/, 'a reload never registers again by itself');
      if (captureDir && width === 390) await page.screenshot({ path: path.join(captureDir, 'ds-back-from-stripe-390.png') });
      assert.equal(await page.locator('.sync-network-number').isVisible(), false, `the card goes once the device is registered at ${width}px`);
      await context.close();
    }
    console.log(`SYNC Network number browser checks passed at ${widths.join(', ')}px: an unregistered device is offered a DS number at its all-in price, and SYNC's header shows the member's own number.`);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
