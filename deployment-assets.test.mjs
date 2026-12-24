import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';

const root = new URL('../../', import.meta.url);
const required = [
  'index.html',
  '404.html',
  'MELOVA_AUTO_CONFIG_ENGINE_V1/engines/auto-config/auto-config-engine.js',
  'MELOVA_QUALITY_CONTROL_ENGINE_V1/engines/quality-control/quality-control-engine.js',
  'MELOVA_CONNECTION_TEST_ENGINE_V2/engines/connection-test/connection-test-engine.js',
  'MELOVA_PROCESSOR_REGISTRY_V2/processor-registry.js'
];

test('Cloudflare Pages package contains every diagnostic engine asset at its public path', async () => {
  for (const path of required) await access(new URL(path, root));
});

test('diagnostic loader points to the packaged AUTO CONFIG asset', async () => {
  const html = await readFile(new URL('index.html', root), 'utf8');
  assert.match(html, /\/MELOVA_AUTO_CONFIG_ENGINE_V1\/engines\/auto-config\/auto-config-engine\.js/);
  assert.match(html, /response\.headers\.get\(['"]content-type['"]\)/);
});

test('diagnostic loader imports the canonical public URL without a synthetic query string', async () => {
  const html = await readFile(new URL('index.html', root), 'utf8');
  assert.match(html, /import\(response\.url \|\| assetUrl\.href\)/);
  assert.doesNotMatch(html, /searchParams\.set\(["']_melova_check["']/);
  assert.match(html, /redirect:\s*["']error["']/);
});
