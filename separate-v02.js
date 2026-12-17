
const FAL_MODEL = "fal-ai/demucs";
const FAL_API = `https://queue.fal.run/${FAL_MODEL}`;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json"
    }
  });
}

async function falRequest(url, apiKey, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      "Authorization": `Key ${apiKey}`,
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.detail || data.message || `FAL AI error ${response.status}`
    );
  }

  return data;
}

export async function handleSeparateV02(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (!env.FAL_KEY) {
    return json({ error: "FAL_KEY is missing in Cloudflare secrets" }, 500);
  }

  try {
    if (request.method === "POST") {
      const body = await request.json();
      const audioUrl = body.audio_url;

      if (!audioUrl) {
        return json({ error: "audio_url is required" }, 400);
      }

      let parsedUrl;
      try {
        parsedUrl = new URL(audioUrl);
      } catch {
        return json({ error: "Invalid audio URL" }, 400);
      }

      if (parsedUrl.protocol !== "https:") {
        return json({ error: "HTTPS audio URL required" }, 400);
      }

      const input = {
        audio_url: audioUrl,
        model: "htdemucs_6s",
        stems: ["vocals", "drums", "bass", "other", "guitar", "piano"],
        shifts: 1,
        overlap: 0.25,
        output_format: "wav"
      };

      const result = await falRequest(
        FAL_API,
        env.FAL_KEY,
        {
          method: "POST",
          body: JSON.stringify(input)
        }
      );

      return json({
        success: true,
        engine: "MELOVA FAL AI DEMUCS",
        request_id: result.request_id,
        status: result.status || "IN_QUEUE"
      }, 202);
    }

    if (request.method === "GET") {
      const url = new URL(request.url);
      const requestId = url.searchParams.get("request_id");
      const action = url.searchParams.get("action") || "status";

      if (!requestId) {
        return json({ error: "request_id is required" }, 400);
      }

      if (!/^[a-zA-Z0-9-]+$/.test(requestId)) {
        return json({ error: "Invalid request_id" }, 400);
      }

      if (action === "result") {
        const result = await falRequest(
          `${FAL_API}/requests/${requestId}`,
          env.FAL_KEY
        );

        return json({
          success: true,
          engine: "MELOVA FAL AI DEMUCS",
          result
        });
      }

      const status = await falRequest(
        `${FAL_API}/requests/${requestId}/status`,
        env.FAL_KEY
      );

      return json({
        success: true,
        request_id: requestId,
        status: status.status,
        details: status
      });
    }

    return json({ error: "Method not allowed" }, 405);

  } catch (error) {
    return json({
      success: false,
      engine: "MELOVA SEPARATION V02",
      error: error.message
    }, 500);
  }
}

export default {
  async fetch(request, env) {
    return handleSeparateV02(request, env);
  }
};
  
