import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestGet as health } from '../functions/api/auto-config/health.js';
import { onRequestGet as routes } from '../functions/api/auto-config/routes.js';
import { onRequestPost as diagnose } from '../functions/api/auto-config/diagnose.js';

test('health returns dynamic operational JSON without OpenAI', async () => {
  const response = await health({ request: new Request('https://example.test/api/auto-config/health') });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.ok, true);
  assert.equal(body.dependencies.openai, 'not_required');
  assert.ok(body.timestamp);
  assert.ok(body.requestId);
});

test('routes publishes the three API endpoints', async () => {
  const body = await (await routes()).json();
  assert.equal(body.ok, true);
  assert.equal(body.routes.length, 3);
});

test('diagnose rejects malformed JSON and unsafe paths', async () => {
  const badJson = await diagnose({ request: new Request('https://example.test/api/auto-config/diagnose', { method: 'POST', body: '{' }) });
  assert.equal(badJson.status, 400);
  const unsafe = await diagnose({ request: new Request('https://example.test/api/auto-config/diagnose', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ targets: ['/../secret'] }) }) });
  assert.equal(unsafe.status, 400);
});
