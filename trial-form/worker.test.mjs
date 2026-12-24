import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';

const GOOD = { name: 'Dana Levi', email: 'dana@example.com', company: 'Nordic Parts', job: 'Match invoices.\nSAP and Outlook.' };

async function post(fields, { origin = 'https://echlonlabs.com', accept = 'application/json', allowed = true, fail = false, method = 'POST' } = {}) {
  const sent = [], keys = [];
  const env = {
    ORIGIN: 'https://echlonlabs.com', TO: 'hello@echlonlabs.com', FROM: 'website@echlonlabs.com',
    LIMIT: { limit: async ({ key }) => (keys.push(key), { success: allowed }) },
    EMAIL: { send: async m => { if (fail) throw Object.assign(new Error('nope'), { code: 'E_X' }); sent.push(m); return { messageId: '1' }; } },
  };
  const res = await worker.fetch(new Request('https://forms.echlonlabs.com/', {
    method, headers: { Origin: origin, Accept: accept, 'CF-Connecting-IP': '203.0.113.9' },
    body: method === 'POST' ? new URLSearchParams(fields) : undefined,
  }), env);
  return { res, sent, keys, body: await res.text() };
}

test('a filled form is emailed to hello@, and Reply goes to the visitor', async () => {
  const { res, sent, keys } = await post(GOOD);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('access-control-allow-origin'), 'https://echlonlabs.com');
  assert.deepEqual(keys, ['203.0.113.9']);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'hello@echlonlabs.com');
  assert.equal(sent[0].from.email, 'website@echlonlabs.com');
  assert.deepEqual(sent[0].replyTo, { email: 'dana@example.com', name: 'Dana Levi' });
  assert.equal(sent[0].subject, 'Free trial: Dana Levi, Nordic Parts');
  for (const v of Object.values(GOOD)) assert.ok(sent[0].text.includes(v), v);
});

test('company is optional', async () => {
  const { res, sent } = await post({ ...GOOD, company: '' });
  assert.equal(res.status, 200);
  assert.equal(sent[0].subject, 'Free trial: Dana Levi');
});

for (const [what, patch] of Object.entries({
  'no name': { name: '  ' }, 'no email': { email: '' }, 'a broken email': { email: 'dana@' },
  'two emails': { email: 'a@b.co,c@d.co' }, 'no job': { job: '' }, 'a job past the limit': { job: 'x'.repeat(3001) },
})) test(`refuses ${what}, says why and sends nothing`, async () => {
  const { res, sent, body } = await post({ ...GOOD, ...patch });
  assert.equal(res.status, 400);
  assert.ok(JSON.parse(body).error);
  assert.equal(sent.length, 0);
});

test('line breaks cannot reach the subject or the reply name', async () => {
  const { sent } = await post({ ...GOOD, name: 'Dana\r\nBcc: x@y.zz', company: 'A\nB' });
  assert.doesNotMatch(sent[0].subject + sent[0].replyTo.name, /[\r\n]/);
});

test('a bot that fills the hidden field is told ok and nothing is sent', async () => {
  const { res, sent } = await post({ ...GOOD, leave_empty: 'x' });
  assert.equal(res.status, 200);
  assert.equal(sent.length, 0);
});

test('other sites, other methods and a flood are refused', async () => {
  for (const [opts, status] of [[{ origin: 'https://evil.example' }, 403], [{ method: 'GET' }, 405], [{ allowed: false }, 429]]) {
    const { res, sent } = await post(GOOD, opts);
    assert.equal(res.status, status);
    assert.equal(sent.length, 0);
  }
});

test('a failed send is reported, never shown as sent', async () => {
  const { res, body } = await post(GOOD, { fail: true });
  assert.equal(res.status, 502);
  assert.ok(JSON.parse(body).error);
});

test('without JavaScript the visitor gets a page, not JSON', async () => {
  const { res, body } = await post(GOOD, { accept: 'text/html' });
  assert.match(res.headers.get('content-type'), /text\/html/);
  assert.match(body, /href="https:\/\/echlonlabs\.com\/"/);
});
