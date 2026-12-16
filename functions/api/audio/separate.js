
const MODEL = "fal-ai/demucs";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "POST, OPTIONS"
    }
  });
}

export async function onRequest({ request, env }) {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Allow-Methods": "POST, OPTIONS"
      }
    });
  }

  if (request.method !== "POST") {
    return json({ error: "METHOD_NOT_ALLOWED" }, 405);
  }

  if (!env.FAL_KEY) {
    return json({ error: "FAL_KEY_NOT_CONFIGURED" }, 500);
  }

  try {
    const body = await request.json();
    const action = body.action || "submit";

    let endpoint;

    if (action === "status" || action === "result") {
      if (!body.request_id) {
        return json({ error: "REQUEST_ID_REQUIRED" }, 400);
      }

      const id = encodeURIComponent(body.request_id);

      endpoint = action === "status"
        ? `https://queue.fal.run/${MODEL}/requests/${id}/status`
        : `https://queue.fal.run/${MODEL}/requests/${id}`;
    } else {
      if (!body.audio_url) {
        return json({ error: "AUDIO_URL_REQUIRED" }, 400);
      }

      let audioUrl;
      try {
        audioUrl = new URL(body.audio_url);
      } catch {
        return json({ error: "INVALID_AUDIO_URL" }, 400);
      }

      if (audioUrl.protocol !== "https:") {
        return json({ error: "HTTPS_REQUIRED" }, 400);
      }

      endpoint = `https://queue.fal.run/${MODEL}`;

      const input = {
        audio_url: body.audio_url,
        model: body.demucs_model || "htdemucs_6s",
        output_format: body.output_format || "mp3"
      };

      if (Array.isArray(body.stems)) {
        input.stems = body.stems;
      }

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Authorization": `Key ${env.FAL_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(input)
      });

      const data = await response.json();
      return json(data, response.status);
    }

    const response = await fetch(endpoint, {
      headers: {
        "Authorization": `Key ${env.FAL_KEY}`
      }
    });

    const data = await response.json();
    return json(data, response.status);

  } catch (error) {
    return json({
      error: "FAL_NETWORK_ERROR",
      message: error.message
    }, 500);
  }
}
  
