// MELOVA — séparation audio Demucs via FAL queue
// Route : POST /api/audio/separate
// Attend le résultat pour conserver le contrat actuel du frontend : { ok:true, stems:{...} }
const MODEL = "fal-ai/demucs";
const MAX_WAIT_MS = 110000;
const POLL_INTERVAL_MS = 1800;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
  });
}

function normalizeStems(result) {
  const names = ["vocals", "drums", "bass", "other", "guitar", "piano"];
  const stems = {};
  for (const name of names) {
    const item = result?.[name];
    if (item && typeof item.url === "string" && item.url.startsWith("https://")) {
      stems[name] = {
        url: item.url,
        file_name: item.file_name || null,
        content_type: item.content_type || "audio/mpeg",
        file_size: item.file_size || null
      };
    }
  }
  return stems;
}

export async function onRequestPost({ request, env }) {
  if (!env.FAL_KEY) return json({ ok: false, error: "FAL_KEY_NOT_CONFIGURED" }, 503);

  let body;
  try { body = await request.json(); }
  catch { return json({ ok: false, error: "INVALID_JSON" }, 400); }

  if (!body.audio_url || !/^https:\/\//i.test(body.audio_url)) {
    return json({ ok: false, error: "AUDIO_URL_REQUIRED" }, 400);
  }

  const headers = {
    Authorization: `Key ${env.FAL_KEY}`,
    "Content-Type": "application/json"
  };

  try {
    const submit = await fetch(`https://queue.fal.run/${MODEL}`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        audio_url: body.audio_url,
        model: body.demucs_model || "htdemucs_6s",
        output_format: body.output_format || "mp3",
        ...(Array.isArray(body.stems) ? { stems: body.stems } : {})
      })
    });

    const job = await submit.json().catch(() => ({}));
    if (!submit.ok || !job.request_id) {
      return json({
        ok: false,
        error: "FAL_SUBMISSION_FAILED",
        provider_status: submit.status,
        details: job.error || job.message || "FAL did not return a request_id"
      }, submit.ok ? 502 : submit.status);
    }

    const deadline = Date.now() + MAX_WAIT_MS;
    while (Date.now() < deadline) {
      const statusResponse = await fetch(
        `https://queue.fal.run/${MODEL}/requests/${encodeURIComponent(job.request_id)}/status`,
        { headers: { Authorization: headers.Authorization } }
      );
      const statusData = await statusResponse.json().catch(() => ({}));

      if (!statusResponse.ok) {
        return json({
          ok: false,
          error: "FAL_STATUS_FAILED",
          provider_status: statusResponse.status,
          details: statusData.error || statusData.message || "Unable to read FAL job status"
        }, 502);
      }

      if (statusData.status === "COMPLETED") {
        const resultResponse = await fetch(
          `https://queue.fal.run/${MODEL}/requests/${encodeURIComponent(job.request_id)}`,
          { headers: { Authorization: headers.Authorization } }
        );
        const result = await resultResponse.json().catch(() => ({}));
        if (!resultResponse.ok) {
          return json({ ok: false, error: "FAL_RESULT_FAILED", provider_status: resultResponse.status }, 502);
        }

        const stems = normalizeStems(result);
        if (!Object.keys(stems).length) {
          return json({ ok: false, error: "FAL_NO_STEMS_RETURNED", request_id: job.request_id }, 502);
        }
        return json({ ok: true, request_id: job.request_id, stems });
      }

      if (statusData.status === "FAILED") {
        return json({
          ok: false,
          error: "FAL_JOB_FAILED",
          request_id: job.request_id,
          details: statusData.error || statusData.logs || null
        }, 502);
      }

      await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL_MS));
    }

    return json({
      ok: false,
      error: "FAL_PROCESSING_TIMEOUT",
      request_id: job.request_id,
      message: "Le traitement continue chez FAL. Relancer une nouvelle séparation pourrait créer une deuxième tâche payante."
    }, 504);
  } catch (error) {
    return json({ ok: false, error: "FAL_NETWORK_ERROR", message: error.message }, 502);
  }
}
