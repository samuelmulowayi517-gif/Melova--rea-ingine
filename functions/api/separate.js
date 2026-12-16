
// MELOVA — API de séparation audio via fal.ai
// Route Cloudflare Pages : /api/separate

const MODEL = 'fal-ai/demucs';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store'
    }
  });
}

export async function onRequestPost({ request, env }) {
  if (!env.FAL_KEY) {
    return json({ ok: false, error: 'FAL_KEY_NOT_CONFIGURED' }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'INVALID_JSON' }, 400);
  }

  const headers = {
    Authorization: `Key ${env.FAL_KEY}`,
    'Content-Type': 'application/json'
  };

  try {
    if (body.action === 'status' || body.action === 'result') {
      if (!body.request_id) {
        return json({ ok: false, error: 'REQUEST_ID_REQUIRED' }, 400);
      }

      const suffix = body.action === 'status'
        ? `/requests/${encodeURIComponent(body.request_id)}/status`
        : `/requests/${encodeURIComponent(body.request_id)}`;

      const response = await fetch(
        `https://queue.fal.run/${MODEL}${suffix}`,
        { headers }
      );

      return json(await response.json(), response.status);
    }

    if (!body.audio_url || !/^https:\/\//i.test(body.audio_url)) {
      return json({ ok: false, error: 'AUDIO_URL_REQUIRED' }, 400);
    }

    const response = await fetch(
      `https://queue.fal.run/${MODEL}`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          audio_url: body.audio_url,
          model: body.demucs_model || 'htdemucs_6s',
          output_format: body.output_format || 'mp3',
          ...(Array.isArray(body.stems) ? { stems: body.stems } : {})
        })
      }
    );

    const data = await response.json();
    return json(data, response.status);

  } catch (error) {
    return json({
      ok: false,
      error: 'FAL_NETWORK_ERROR',
      message: error.message
    }, 502);
  }
}
  
