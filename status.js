import { json, methodNotAllowed } from '../_shared/response.js';

const engines = [
  { id: 'AUTO_CONFIG_ENGINE', label: 'MELOVA AUTO CONFIG ENGINE', status: 'CLIENT_MODULE_REQUIRES_RUNTIME_CHECK' },
  { id: 'QUALITY_CONTROL_ENGINE', label: 'MELOVA QUALITY CONTROL ENGINE', status: 'CLIENT_MODULE_REQUIRES_RUNTIME_CHECK' },
  { id: 'CONNECTION_TEST_ENGINE', label: 'MELOVA CONNECTION TEST ENGINE', status: 'CLIENT_MODULE_REQUIRES_RUNTIME_CHECK' },
  { id: 'PROCESSOR_REGISTRY', label: 'MELOVA PROCESSOR REGISTRY', status: 'DECLARATION_ONLY_NOT_FUNCTIONAL_CERTIFICATION' }
];

export function onRequest(context) {
  if (context.request.method !== 'GET') return methodNotAllowed();
  return json({
    ok: true,
    service: 'MELOVA ENGINE STATUS API',
    status: 'API_READY',
    engines,
    note: 'Cette route confirme la disponibilité de l’API, pas le chargement ni le fonctionnement des moteurs dans le navigateur.',
    productionAuthorized: false,
    secretsRead: false,
    timestamp: new Date().toISOString()
  });
}
