// MELOVA — création d'une URL d'upload FAL CDN v3
// Route : POST /api/audio/upload
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
  });
}

export async function onRequestPost({ request, env }) {
  if (!env.FAL_KEY) return json({ ok: false, error: "FAL_KEY_NOT_CONFIGURED" }, 503);

  let body;
  try { body = await request.json(); }
  catch { return json({ ok: false, error: "INVALID_JSON" }, 400); }

  const fileName = String(body.file_name || "").split(/[\\/]/).pop();
  const contentType = String(body.content_type || "application/octet-stream");
  const fileSize = Number(body.file_size);

  if (!fileName || !Number.isFinite(fileSize) || fileSize < 1 || fileSize > 90 * 1024 * 1024) {
    return json({ ok: false, error: "INVALID_FILE_METADATA", max_size_mb: 90 }, 400);
  }

  try {
    const response = await fetch(
      "https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3",
      {
        method: "POST",
        headers: {
          Authorization: `Key ${env.FAL_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ file_name: fileName, content_type: contentType })
      }
    );

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return json({
        ok: false,
        error: "FAL_UPLOAD_INIT_FAILED",
        provider_status: response.status,
        details: data.error?.message || data.message || "FAL storage rejected the upload initialization"
      }, response.status);
    }

    if (!data.upload_url || !data.file_url) {
      return json({ ok: false, error: "FAL_UPLOAD_RESPONSE_INCOMPLETE" }, 502);
    }

    return json({
      ok: true,
      upload_url: data.upload_url,
      file_url: data.file_url,
      headers: data.headers || { "Content-Type": contentType }
    });
  } catch (error) {
    return json({ ok: false, error: "FAL_UPLOAD_NETWORK_ERROR", message: error.message }, 502);
  }
}
