export function json(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store, max-age=0',
      'x-content-type-options': 'nosniff'
    }
  });
}

export function methodNotAllowed() {
  return json({ ok: false, error: 'METHOD_NOT_ALLOWED', message: 'Cette route accepte uniquement GET.' }, 405);
}
