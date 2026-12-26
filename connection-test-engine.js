/**
 * MELOVA CONNECTION TEST ENGINE V2.0.1
 * Read-only connectivity checks. GET requests only; never submits audio or paid jobs.
 * Secrets are never read, logged, or returned.
 */
const safeText = value => String(value ?? '').replace(/(FAL_KEY|API_KEY|TOKEN|SECRET)\s*[:=]\s*[^\s,;]+/gi, '$1=[REDACTED]').slice(0, 240);
const clampTimeout = value => Math.min(15000, Math.max(1000, Number(value) || 6000));

async function get(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { method: 'GET', headers: { accept: 'application/json' }, cache: 'no-store', redirect: 'error', signal: controller.signal });
  } finally { clearTimeout(timer); }
}

function candidateRoutes(processor) {
  const routes = Array.isArray(processor?.routes) ? processor.routes : [];
  return routes.map(route => typeof route === 'string' ? { path: route, method: 'GET' } : route)
    .filter(route => route && (route.method || 'GET').toUpperCase() === 'GET' && typeof route.path === 'string' && route.path.startsWith('/'));
}

export async function testProcessorConnections(options = {}) {
  const registry = Array.isArray(options.registry) ? options.registry : [];
  const timeoutMs = clampTimeout(options.timeoutMs);
  let base;
  try { base = new URL(options.baseUrl); }
  catch { return { summary: { total: registry.length, passed: 0, blocked: 0, notTested: registry.length }, results: registry.map(p => ({ id: safeText(p?.id || 'unknown'), status: 'NOT_TESTED', message: 'Base URL invalide.' })) }; }
  if (base.protocol !== 'https:' && base.hostname !== 'localhost' && base.hostname !== '127.0.0.1') {
    return { summary: { total: registry.length, passed: 0, blocked: 0, notTested: registry.length }, results: registry.map(p => ({ id: safeText(p?.id || 'unknown'), status: 'NOT_TESTED', message: 'HTTPS requis.' })) };
  }
  const results = [];
  for (const processor of registry) {
    const id = safeText(processor?.id || 'unknown');
    const routes = candidateRoutes(processor);
    if (processor?.enabled === false || processor?.available === false) {
      results.push({ id, status: 'NOT_TESTED', message: 'Processeur désactivé ou déclaré indisponible ; aucun test fonctionnel lancé.' });
      continue;
    }
    if (!routes.length) {
      results.push({ id, status: 'NOT_TESTED', message: 'Aucun point d’entrée GET explicitement déclaré pour ce processeur.' });
      continue;
    }
    let passed = 0, blocked = 0;
    const details = [];
    for (const route of routes) {
      try {
        const target = new URL(route.path, base);
        if (target.origin !== base.origin) throw new Error('Route externe ignorée par sécurité.');
        const response = await get(target.toString(), timeoutMs);
        if (response.ok) { passed++; details.push({ path: route.path, status: 'PASS', message: `HTTP ${response.status}` }); }
        else { blocked++; details.push({ path: route.path, status: 'BLOCKED', message: `HTTP ${response.status}` }); }
      } catch (error) { blocked++; details.push({ path: route.path, status: 'BLOCKED', message: safeText(error?.name === 'AbortError' ? 'Délai dépassé.' : error?.message || 'Connexion impossible.') }); }
    }
    results.push({ id, status: blocked ? (passed ? 'PARTIAL' : 'BLOCKED') : 'PASS', message: `${passed} point(s) GET accessible(s), ${blocked} bloqué(s). L’accès HTTP ne certifie pas le traitement fonctionnel.`, routes: details });
  }
  const passed = results.filter(x => x.status === 'PASS').length;
  const blocked = results.filter(x => x.status === 'BLOCKED' || x.status === 'PARTIAL').length;
  const notTested = results.filter(x => x.status === 'NOT_TESTED').length;
  return { summary: { total: results.length, passed, blocked, notTested }, results };
}

export async function testWorkerConnections(options = {}) {
  const raw = String(options.workerUrl || '').trim();
  if (!raw) return { status: 'NOT_TESTED', message: 'URL du Worker non renseignée ; aucune connexion distante effectuée.', routes: [] };
  let base;
  try { base = new URL(raw); } catch { return { status: 'BLOCKED', message: 'URL du Worker invalide.', routes: [] }; }
  if (base.protocol !== 'https:') return { status: 'BLOCKED', message: 'Le Worker doit utiliser HTTPS.', routes: [] };
  const timeoutMs = clampTimeout(options.timeoutMs);
  const routes = ['/api/health'];
  const results = [];
  for (const path of routes) {
    try {
      const response = await get(new URL(path, base).toString(), timeoutMs);
      results.push({ path, status: response.ok ? 'PASS' : 'BLOCKED', message: `HTTP ${response.status}` });
    } catch (error) { results.push({ path, status: 'BLOCKED', message: safeText(error?.name === 'AbortError' ? 'Délai dépassé.' : error?.message || 'Connexion impossible.') }); }
  }
  const passed = results.every(x => x.status === 'PASS');
  return { status: passed ? 'PASS' : 'BLOCKED', message: passed ? 'Route de santé accessible ; cela ne certifie pas les traitements audio.' : 'La route de santé du Worker est inaccessible.', routes: results };
}
