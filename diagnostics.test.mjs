import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest as health } from '../health.js';
import { onRequest as version } from '../version.js';
import { onRequest as engines } from '../engines/status.js';
import { onRequest as diagnostics } from './diagnostics.js';

const get = url => ({ request: new Request(`https://melova.test${url}`) });

test('health endpoint responds with JSON and no secret access', async () => {
  const response = await health(get('/api/health'));
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.status, 'API_READY');
  assert.equal(body.secretsRead, false);
});

test('version endpoint identifies the deployed application', async () => {
  const body = await (await version(get('/api/version'))).json();
  assert.equal(body.version, 'V955');
});

test('engine status endpoint does not falsely certify processor execution', async () => {
  const body = await (await engines(get('/api/engines/status'))).json();
  assert.equal(body.status, 'API_READY');
  assert.ok(body.engines.every(engine => engine.status.includes('REQUIRES') || engine.status.includes('DECLARATION_ONLY')));
  assert.equal(body.productionAuthorized, false);
});

test('autoconfig endpoint confirms API route only and stays read-only', async () => {
  const body = await (await diagnostics(get('/api/autoconfig/diagnostics'))).json();
  assert.equal(body.apiStatus, 'API_READY');
  assert.equal(body.checks.apiRoute, 'PASS');
  assert.equal(body.checks.secretAccess, 'NOT_PERFORMED');
  assert.equal(body.checks.productionDeployment, 'NOT_AUTHORIZED');
});

test('diagnostic endpoints reject non-GET methods', async () => {
  const context = { request: new Request('https://melova.test/api/health', { method: 'POST' }) };
  const response = await health(context);
  assert.equal(response.status, 405);
});
