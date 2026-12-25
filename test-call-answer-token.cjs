// SYNC answers a call by itself only with a one-time token written by this phone's own Accept, for that call, in the last
// 2 minutes. Any other link rings and waits for a tap.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');

const chat = fs.readFileSync('assets/chat.js', 'utf8').replace(/\r\n/g, "\n");
const worker = fs.readFileSync('service-worker.js', 'utf8').replace(/\r\n/g, "\n");
const incoming = fs.readFileSync('assets/incoming-calls.js', 'utf8').replace(/\r\n/g, "\n");
const feed = fs.readFileSync('feed.html', 'utf8').replace(/\r\n/g, "\n");
const line = (source, start) => source.split('\n').find(text => text.startsWith(start));

// One fake Cache Storage, shared by the worker and the pages as on a phone (same origin).
function storage() {
  const named = new Map();
  return {
    named,
    async open(name) {
      if (!named.has(name)) named.set(name, new Map());
      const entries = named.get(name);
      return {
        async match(key) { const body = entries.get(String(key)); return body === undefined ? undefined : new Response(body); },
        async put(key, response) { entries.set(String(key), await response.text()); },
        async delete(key) { return entries.delete(String(key)); },
        async keys() { return [...entries.keys()]; }
      };
    }
  };
}

const CALL = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const claimSource = line(chat, 'async function claimCallAnswer(');
assert.ok(claimSource, 'chat.js has claimCallAnswer');
const handleSource = line(chat, 'async function handleEvent(');
const writerSource = incoming.match(/ {2}async function answerToken\(callId\) \{[\s\S]*?\n {2}\}\n/)?.[0];
assert.ok(writerSource, 'incoming-calls.js has answerToken');

function pages(caches, now = () => Date.now()) {
  const clock = { now };
  const context = vm.createContext({ globalThis: null, caches, crypto: webcrypto, Response, Date: clock, JSON, Number, String, Boolean, Array, Uint8Array });
  context.globalThis = context;
  vm.runInContext(claimSource + '\n' + writerSource, context);
  return context;
}

(async () => {
  // The in-app Accept writes a token that SYNC accepts once, for that call only.
  let caches = storage();
  let page = pages(caches);
  const token = await page.answerToken(CALL);
  assert.match(token, /^[a-f0-9]{32}$/, 'a 128-bit random token');
  assert.equal(await page.claimCallAnswer(token, OTHER), false, 'a token for one call never answers another');
  assert.equal(await page.claimCallAnswer(token, CALL), false, 'a token is used up by the first try, right or wrong');
  const second = await page.answerToken(CALL);
  assert.equal(await page.claimCallAnswer(second, CALL), true, 'the token answers the call it was written for');
  assert.equal(await page.claimCallAnswer(second, CALL), false, 'a token answers once');
  assert.equal(caches.named.get('danzstak-call-answers').size, 0, 'used tokens are removed');

  // A made-up token, a missing one or a malformed one never answers.
  assert.equal(await page.claimCallAnswer('0'.repeat(32), CALL), false, 'a token this phone never wrote never answers');
  assert.equal(await page.claimCallAnswer('', CALL), false);
  assert.equal(await page.claimCallAnswer(null, CALL), false);
  assert.equal(await page.claimCallAnswer('../call-answer/x', CALL), false);
  assert.equal(await page.claimCallAnswer(token, ''), false, 'no call ID, no answer by itself');
  assert.equal(await pages(undefined).claimCallAnswer(token, CALL), false, 'with no storage SYNC rings');
  assert.equal(await pages(undefined).answerToken(CALL), '', 'with no storage there is no token');
  assert.equal(await page.answerToken('not-a-call'), '', 'only a real call ID gets a token');

  // A token older than 2 minutes doesn't answer, and old tokens are tidied away.
  let now = Date.now();
  caches = storage();
  page = pages(caches, () => now);
  const old = await page.answerToken(CALL);
  const fresh = await page.answerToken(CALL);
  now += 121000;
  assert.equal(await page.claimCallAnswer(old, CALL), false, 'a token older than 2 minutes does not answer');
  assert.equal(caches.named.get('danzstak-call-answers').size, 0, 'expired tokens are removed');
  assert.equal(await page.claimCallAnswer(fresh, CALL), false);

  // handleEvent: the answer link alone rings; with a granted token it answers; a wish cancelled meanwhile stays cancelled.
  async function offer(claim, autoAnswer = true) {
    let accepted = 0, rang = 0;
    const state = vm.createContext({ endedCalls: new Set(), pending: null, peer: null, autoAnswer, answerClaim: claim, autoAnswerDeadline: Date.now() + 60000, requestedCallId: CALL, requestedContact: 'caller@example.com', Date, t: value => value, tf: value => value, els: { email: {}, incomingLabel: {} }, accept: async () => { accepted++; }, ring() { rang++; } });
    vm.runInContext(handleSource, state);
    await state.handleEvent({ eventId: 'e1', signalType: 'offer', callId: CALL, senderEmail: 'caller@example.com', senderName: 'Caller', mode: 'video' });
    return { accepted, rang, state };
  }
  let result = await offer(Promise.resolve(false));
  assert.deepEqual([result.accepted, result.rang], [0, 1], 'an answer link without a valid token rings and waits for a tap');
  assert.equal(result.state.answerClaim, null);
  result = await offer(Promise.resolve(true));
  assert.deepEqual([result.accepted, result.rang], [1, 0], 'this phone\'s own Accept still answers in one tap');
  result = await offer(Promise.resolve(true), false);
  assert.deepEqual([result.accepted, result.rang], [0, 1], 'a granted token never re-arms an answer SYNC already called off');

  // The page reads the token as the first offer arrives, and only for an answer link; the address loses it at once.
  assert.match(chat, /answerRequested=messageParams\.get\("answer"\)==="1";let autoAnswer=answerRequested,answerClaim=answerRequested\?claimCallAnswer\(messageParams\.get\("answerToken"\),requestedCallId\):null/);
  assert.match(chat, /messageParams\.delete\("answer"\);messageParams\.delete\("answerToken"\);history\.replaceState/);
  assert.match(handleSource, /^async function handleEvent\(event\)\{if\(pending\?\.eventId===event\.eventId\)return false;if\(answerClaim&&event\.signalType==="offer"\)\{const granted=await answerClaim;if\(answerClaim\)\{answerClaim=null;autoAnswer=autoAnswer&&granted;\}\}/, 'the token is checked before any offer can be answered');

  // The lock-screen Accept writes the token before SYNC opens, and SYNC accepts it.
  caches = storage();
  const handlers = {}, opened = [];
  const self = { location: { origin: 'https://danzstak.com' }, navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/131.0.0.0 Mobile' }, crypto: webcrypto, addEventListener: (name, handler) => { handlers[name] = handler; },
    clients: { matchAll: async () => [], openWindow: async destination => { opened.push(destination); return { focus: async () => {} }; } } };
  vm.runInNewContext(worker, { self, URL, setTimeout, caches, Response });
  let pending;
  handlers.notificationclick({ action: 'answer', notification: { data: { url: '/messages.html?member=33333333-3333-4333-8333-333333333333', type: 'call', callId: CALL }, close() {} }, waitUntil: promise => { pending = promise; } });
  await pending;
  const address = new URL(opened.at(-1));
  assert.equal(address.pathname, '/sync/');
  assert.equal(address.searchParams.get('answer'), '1');
  assert.equal(address.searchParams.get('callId'), CALL);
  assert.match(address.searchParams.get('answerToken'), /^[a-f0-9]{32}$/, 'Accept on the lock screen carries a token');
  assert.equal(await pages(caches).claimCallAnswer(address.searchParams.get('answerToken'), CALL), true, 'SYNC accepts the lock screen\'s token');
  // Tapping the call itself (not Accept) carries no token.
  handlers.notificationclick({ action: '', notification: { data: { url: '/messages.html', type: 'call', callId: CALL }, close() {} }, waitUntil: promise => { pending = promise; } });
  await pending;
  assert.equal(new URL(opened.at(-1)).searchParams.has('answerToken'), false);
  assert.match(worker, /key !== HANDLED_CALLS && key !== CALL_ANSWERS && key !== SHARE_CACHE/, 'a worker update keeps the token store');

  // The in-app Accept hands its token to SYNC on every path.
  assert.match(incoming, /window\.openMessageDrawer\(event\.senderEmail, true, event\.callId, await answerToken\(event\.callId\)\)/);
  assert.match(incoming, /const token = await answerToken\(event\.callId\);\n\s+if \(token\) destination\.searchParams\.set\("answerToken", token\);\n\s+location\.assign\(destination\.href\)/);
  assert.match(feed, /function openMessageDrawer\(contact = "", answerCall = false, callId = "", answerToken = ""\)/);
  assert.equal(feed.match(/if \(answerCall && callId && answerToken\) target\.searchParams\.set\("answerToken", answerToken\);/g)?.length, 2, 'the phone and desktop drawer paths both pass the token');

  console.log('Call answer token checks passed: an answer link alone rings; the lock-screen and in-app Accept write a one-time, 2-minute token bound to the call; SYNC answers by itself only with it, and uses it up.');
})().catch(error => { console.error(error); process.exit(1); });
