if (request.method === "POST" && new URL(request.url).pathname === "/api/audio/upload") {
  const type = request.headers.get("content-type") || "";
  const size = Number(request.headers.get("content-length"));
  if (!type.startsWith("audio/")) return json({ ok: false, error: "Fichier audio requis" }, 415);
  if (!size || size > 50 * 1024 * 1024) return json({ ok: false, error: "50 Mo maximum" }, 413);

  const key = `uploads/${crypto.randomUUID()}`;
  await env.AUDIO.put(key, request.body, { httpMetadata: { contentType: type } });
  return json({ ok: true, key }, 201);
}
