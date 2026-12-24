import { json, methodNotAllowed } from '../_shared/response.js';

export function onRequest(context) {
  if (context.request.method !== 'GET') return methodNotAllowed();
  const url = new URL(context.request.url);
  return json({
    ok: true,
    service: 'MELOVA AUTO CONFIG API',
    apiStatus: 'API_READY',
    diagnosticMode: 'READ_ONLY',
    applicationOrigin: url.origin,
    checks: {
      apiRoute: 'PASS',
      secretAccess: 'NOT_PERFORMED',
      cloudflareBindingsMutation: 'NOT_PERFORMED',
      processorExecution: 'NOT_PERFORMED',
      productionDeployment: 'NOT_AUTHORIZED'
    },
    nextStep: 'Le navigateur doit encore charger le module AUTO CONFIG et exécuter ses contrôles locaux.',
    timestamp: new Date().toISOString()
  });
}
