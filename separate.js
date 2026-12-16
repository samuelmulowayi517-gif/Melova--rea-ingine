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
  if (!(request.headers.get("content-type") || "").toLowerCase().includes("application/json")) {
    return fail("URL audio FAL.ai requise. Utiliser le téléversement direct sécurisé.", 415);
  }

  let input;
  try { input = await request.json(); }
  catch { return fail("Requête audio illisible.", 400); }

  let audioUrl;
  try { audioUrl = new URL(input?.audio_url); }
  catch { return fail("Adresse du fichier audio invalide.", 400); }
  if (audioUrl.protocol !== "https:" || !["v3.fal.media", "v3b.fal.media"].includes(audioUrl.hostname) ||
      !audioUrl.pathname.startsWith("/files/")) {
    return fail("Le fichier doit d'abord être téléversé sur le stockage sécurisé FAL.ai.", 400);
  }

  try {
    const upstream = await fetch("https://fal.run/fal-ai/demucs", {
      method: "POST",
      headers: {
        "Authorization": `Key ${falKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        audio_url: audioUrl.href,
        model: "htdemucs_6s",
        stems: ["vocals", "drums", "bass", "other", "guitar", "piano"],
        output_format: "mp3"
      })
    });

    const raw = await upstream.text();
    let result;
    try { result = JSON.parse(raw); } catch { result = null; }
    if (!upstream.ok) {
      const message = result?.detail || result?.error || `fal.ai HTTP ${upstream.status}`;
      return fail(typeof message === "string" ? message.slice(0, 300) : `fal.ai HTTP ${upstream.status}`, 502);
    }

    const stems = {};
    for (const name of ["vocals", "drums", "bass", "other", "guitar", "piano"]) {
      const item = result?.[name];
      if (item && typeof item.url === "string" && item.url.startsWith("https://")) {
        stems[name] = {
          url: item.url,
          content_type: item.content_type || "audio/mpeg",
          file_name: item.file_name || `${name}.mp3`
        };
      }
    }
    if (!stems.vocals) return fail("fal.ai n'a pas retourné la piste vocale attendue.", 502);
    return json({ ok: true, provider: "fal.ai", model: "fal-ai/demucs", stems });
  } catch {
    return fail("Échec de la séparation audio auprès de fal.ai.", 502);
  }
}
