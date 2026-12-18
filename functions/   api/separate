
const FAL_ENDPOINT = "fal-ai/demucs";
const FAL_QUEUE = "https://queue.fal.run";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: CORS_HEADERS
  });
}

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: CORS_HEADERS
    });
  }

  if (request.method !== "POST") {
    return json({ error: "Méthode non autorisée." }, 405);
  }

  if (!env.FAL_KEY) {
    return json({
      error: "Configuration FAL_KEY absente dans Cloudflare."
    }, 500);
  }

  try {
    const body = await request.json();
    const action = body.action || "submit";

    const headers = {
      "Authorization": `Key ${env.FAL_KEY}`,
      "Content-Type": "application/json"
    };

    // 1. Lancer la séparation audio
    if (action === "submit") {
      const { audio_url } = body;

      if (!audio_url) {
        return json({
          error: "L'adresse audio (audio_url) est obligatoire."
        }, 400);
      }

      let audio;
      try {
        audio = new URL(audio_url);
      } catch {
        return json({ error: "URL audio invalide." }, 400);
      }

      if (audio.protocol !== "https:") {
        return json({
          error: "Une adresse audio HTTPS est nécessaire."
        }, 400);
      }

      const allowedStems = [
        "vocals", "drums", "bass",
        "other", "guitar", "piano"
      ];

      const stems = body.stems || [
        "vocals", "drums", "bass",
        "other", "guitar", "piano"
      ];

      if (
        !Array.isArray(stems) ||
        stems.length === 0 ||
        stems.some(s => !allowedStems.includes(s))
      ) {
        return json({ error: "Pistes demandées invalides." }, 400);
      }

      const response = await fetch(
        `${FAL_QUEUE}/${FAL_ENDPOINT}`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            audio_url: audio.href,
            model: body.model || "htdemucs_6s",
            stems,
            output_format: "mp3"
          })
        }
      );

      const result = await response.json();

      if (!response.ok) {
        return json({
          error: "Fal.ai a refusé la demande.",
          details: result
        }, response.status);
      }

      return json({
        success: true,
        message: "Séparation audio envoyée à Fal.ai.",
        request_id: result.request_id,
        status: "IN_QUEUE"
      }, 202);
    }

    // 2. Vérifier l'état du traitement
    if (action === "status") {
      const id = body.request_id;

      if (!id || !/^[a-zA-Z0-9-]+$/.test(id)) {
        return json({ error: "Identifiant invalide." }, 400);
      }

      const response = await fetch(
        `${FAL_QUEUE}/${FAL_ENDPOINT}/requests/${id}/status`,
        { headers }
      );

      const result = await response.json();

      return json(result, response.status);
    }

    // 3. Récupérer les pistes séparées
    if (action === "result") {
      const id = body.request_id;

      if (!id || !/^[a-zA-Z0-9-]+$/.test(id)) {
        return json({ error: "Identifiant invalide." }, 400);
      }

      const response = await fetch(
        `${FAL_QUEUE}/${FAL_ENDPOINT}/requests/${id}`,
        { headers }
      );

      const result = await response.json();

      return json(result, response.status);
    }

    return json({ error: "Action inconnue." }, 400);

  } catch (error) {
    return json({
      error: "Erreur du moteur MELOVA RÉA.",
      details: error.message
    }, 500);
  }
    }
  
