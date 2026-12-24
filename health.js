import { json, methodNotAllowed } from './_shared/response.js';

export function onRequest(context) {
  if (context.request.method !== 'GET') return methodNotAllowed();
  return json({
    ok: true,
    service: 'MELOVA PROGRESSION 30 API',
    status: 'API_READY',
    mode: 'READ_ONLY_DIAGNOSTICS',
    timestamp: new Date().toISOString(),
    secretsRead: false
  });
}
