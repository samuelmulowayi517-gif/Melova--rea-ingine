import { json, methodNotAllowed } from './_shared/response.js';

export function onRequest(context) {
  if (context.request.method !== 'GET') return methodNotAllowed();
  return json({
    ok: true,
    application: 'MELOVA PROGRESSION 30',
    version: 'V959',
    apiVersion: '1.0.0',
    deployment: 'CLOUDFLARE_PAGES_FUNCTIONS',
    timestamp: new Date().toISOString()
  });
}
