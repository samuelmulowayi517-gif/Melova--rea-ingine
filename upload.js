const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});
const fail = (error, status) => json({ ok: false, error }, status);

export async function onRequestPost({ request, env }) {
  const falKey = env.FAL_KEY;
  if (typeof falKey !== "string" || !falKey.trim()) {
    return fail("Service IA non configuré : secret FAL_KEY absent dans Cloudflare Pages.", 503);
  }

  let input;
  try { input = await request.json(); }
  catch { return fail("Métadonnées du fichier illisibles.", 400); }

  const fileName = String(input?.file_name || "").trim().replace(/[\\r\\n"]/g, "_").slice(0, 180);
  const contentType = String(input?.content_type || "application/octet-stream").toLowerCase();
  if (!fileName) return fail("Nom du fichier audio manquant.", 400);
  if (!contentType.startsWith("audio/") &&
      !["application/ogg", "application/octet-stream"].includes(contentType)) {
    return fail("Format audio non pris en charge.", 415);
  }

  try {
    const upstream = await fetch("https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3", {
      method: "POST",
      headers: {
        "Authorization": `Key ${falKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ file_name: fileName, content_type: contentType })
    });
    const result = await upstream.json().catch(() => null);
    if (!upstream.ok || !result?.upload_url || !result?.file_url) {
      const message = result?.detail || result?.error || `fal.ai upload HTTP ${upstream.status}`;
      return fail(typeof message === "string" ? message.slice(0, 300) : "Impossible de préparer le téléversement FAL.ai.", 502);
    }
    const upload = new URL(result.upload_url);
    const file = new URL(result.file_url);
    if (upload.protocol !== "https:" || !upload.hostname.endsWith(".fal.media") ||
        file.protocol !== "https:" || !["v3.fal.media", "v3b.fal.media"].includes(file.hostname)) {
      return fail("FAL.ai a retourné une adresse de téléversement non autorisée.", 502);
    }
    return json({ ok: true, upload_url: result.upload_url, file_url: result.file_url });
  } catch {
    return fail("Impossible de joindre le service de stockage FAL.ai.", 502);
  }
}
