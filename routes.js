function json(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

export async function onRequestGet() {
  return json({
    ok: true,
    service: 'MELOVA AUTO CONFIG API',
    routes: [
      { method: 'GET', path: '/api/auto-config/health', purpose: 'État réel de disponibilité de l’API' },
      { method: 'GET', path: '/api/auto-config/routes', purpose: 'Liste des routes exposées' },
      { method: 'POST', path: '/api/auto-config/diagnose', purpose: 'Vérification dynamique des fichiers et moteurs' }
    ]
  });
}
