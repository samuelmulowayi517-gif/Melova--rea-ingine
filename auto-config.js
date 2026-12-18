/* MELOVA AUTO CONFIG ENGINE v1
 * Diagnostic and automatic readiness discovery for the existing MELOVA Pages app.
 * Does not expose, request, or write secrets. It never changes production bindings.
 */
(() => {
  "use strict";
  if (window.MELOVA_AUTO_CONFIG_ENGINE) return;

  const API = {
    version: "/api/version",
    engines: "/api/engines/status",
    health: "/api/health"
  };

  const state = { running: false, lastRun: null, results: {} };
  const el = (tag, attrs = {}, children = []) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (key === "class") node.className = value;
      else if (key === "text") node.textContent = value;
      else node.setAttribute(key, value);
    }
    for (const child of children) node.append(child);
    return node;
  };

  const style = el("style");
  style.textContent = `
    #melova-auto-config-launch{position:fixed;right:14px;bottom:18px;z-index:99990;
      border:1px solid #d7ad53;border-radius:999px;padding:12px 16px;background:#211b11;
      color:#f5dfaa;font:700 13px system-ui;box-shadow:0 5px 22px #0008;cursor:pointer}
    #melova-auto-config-panel{position:fixed;inset:auto 12px 76px auto;width:min(410px,calc(100vw - 24px));
      max-height:min(72vh,650px);overflow:auto;z-index:99991;background:#17140f;color:#fff8e8;
      border:1px solid #80632e;border-radius:16px;padding:16px;box-shadow:0 12px 40px #000b;
      font:14px/1.45 system-ui;display:none}
    #melova-auto-config-panel h2{font-size:18px;margin:0 0 5px}
    #melova-auto-config-panel p{color:#c9c0ae;margin:5px 0 12px}
    #melova-auto-config-panel .mac-row{padding:9px 0;border-top:1px solid #403522}
    #melova-auto-config-panel .mac-name{font-weight:700}
    #melova-auto-config-panel .mac-detail{font-size:12px;color:#c9c0ae;margin-top:3px;overflow-wrap:anywhere}
    #melova-auto-config-panel .mac-good{color:#8ce0b8}
    #melova-auto-config-panel .mac-warn{color:#f4ce77}
    #melova-auto-config-panel .mac-bad{color:#ff9a8d}
    #melova-auto-config-panel button{border:1px solid #987638;border-radius:9px;padding:9px 12px;
      background:#302617;color:#ffe7b0;font-weight:700;cursor:pointer;margin:8px 6px 0 0}
    #melova-auto-config-panel .mac-close{float:right;margin:0 0 8px 8px}
    @media(max-width:480px){#melova-auto-config-panel{right:8px;bottom:72px;width:calc(100vw - 16px)}}
  `;
  document.head.append(style);

  const launch = el("button", { id: "melova-auto-config-launch", type: "button", text: "⚙ MELOVA AUTO CONFIG" });
  const panel = el("section", { id: "melova-auto-config-panel", role: "dialog", "aria-label": "MELOVA Auto Config Engine" });
  const heading = el("h2", { text: "MELOVA AUTO CONFIG ENGINE" });
  const close = el("button", { class: "mac-close", type: "button", text: "Fermer" });
  const intro = el("p", { text: "Diagnostic automatique des connexions, services et configurations disponibles." });
  const summary = el("div", { id: "mac-summary", text: "Diagnostic en attente…" });
  const list = el("div", { id: "mac-results" });
  const refresh = el("button", { type: "button", text: "Relancer le diagnostic" });
  const note = el("p", { text: "Sécurité : les clés API restent dans les secrets Cloudflare. Ce moteur les vérifie indirectement via l’état des services ; il ne les affiche ni ne les modifie." });
  panel.append(close, heading, intro, summary, list, refresh, note);
  document.body.append(launch, panel);

  const row = (name, status, detail = "") => {
    const item = el("div", { class: "mac-row" });
    const title = el("div", { class: "mac-name", text: name });
    const value = el("div", { class: status === "OK" ? "mac-good" : status === "À vérifier" ? "mac-warn" : "mac-bad", text: status });
    item.append(title, value);
    if (detail) item.append(el("div", { class: "mac-detail", text: detail }));
    list.append(item);
  };

  async function getJson(path) {
    const response = await fetch(path, { method: "GET", cache: "no-store", credentials: "same-origin" });
    let data = null;
    try { data = await response.json(); } catch {}
    return { response, data };
  }

  async function run() {
    if (state.running) return;
    state.running = true;
    refresh.disabled = true;
    summary.textContent = "Analyse des services MELOVA…";
    list.replaceChildren();

    const [version, engines, health] = await Promise.all([
      getJson(API.version).catch(error => ({ error })),
      getJson(API.engines).catch(error => ({ error })),
      getJson(API.health).catch(error => ({ error }))
    ]);

    let okCount = 0, total = 3;
    const addCheck = (name, result, detail) => {
      const status = result ? "OK" : "À vérifier";
      if (result) okCount++;
      row(name, status, detail);
    };

    addCheck("API MELOVA", !!version.response?.ok && version.data?.ok === true,
      version.data ? `Version ${version.data.release || "non indiquée"} · ${version.data.service || "service détecté"}` :
      (version.error?.message || `HTTP ${version.response?.status || "indisponible"}`));

    const d = engines.data;
    addCheck("Centre des moteurs", !!engines.response?.ok && d?.ok === true,
      d ? `Base : ${d.database || "état inconnu"} · Tables manquantes : ${(d.missingTables || []).join(", ") || "aucune"}` :
      (engines.error?.message || `HTTP ${engines.response?.status || "indisponible"}`));

    const h = health.data;
    addCheck("Santé de la plateforme", !!health.response?.ok && h?.ok === true,
      h ? `Base : ${h.database || "état inconnu"} · Configuration : ${h.configReady ? "prête" : "incomplète"}` :
      (health.error?.message || `HTTP ${health.response?.status || "indisponible"}`));

    if (d?.security) {
      total += 2;
      addCheck("Secret de limitation", d.security.rateLimitSecretConfigured === true,
        d.security.rateLimitSecretConfigured ? "Secret présent et longueur minimale vérifiée." : "Secret Cloudflare manquant ou invalide.");
      addCheck("Jeton administrateur", d.security.adminTokenConfigured === true,
        d.security.adminTokenConfigured ? "Jeton présent et longueur minimale vérifiée." : "Secret Cloudflare manquant ou invalide.");
    }
    if (d?.schema) {
      for (const [key, ready] of Object.entries(d.schema)) {
        total++;
        addCheck(`Schéma : ${key}`, ready === true, ready ? "Table accessible." : "Table absente ou inaccessible.");
      }
    }
    if (d?.integrations) {
      for (const [key, ready] of Object.entries(d.integrations)) {
        total++;
        addCheck(`Intégration : ${key}`, ready === true, ready ? "Déclarée disponible par le serveur." : "Non activée ou non déclarée disponible.");
      }
    }
    summary.textContent = `${okCount} vérification(s) positive(s) sur ${total}. Dernier contrôle : ${new Date().toLocaleString()}.`;
    state.lastRun = new Date().toISOString();
    state.results = { version: version.data, engines: d, health: h };
    state.running = false;
    refresh.disabled = false;
  }

  launch.addEventListener("click", () => {
    panel.style.display = panel.style.display === "block" ? "none" : "block";
    if (panel.style.display === "block" && !state.lastRun) run();
  });
  close.addEventListener("click", () => { panel.style.display = "none"; });
  refresh.addEventListener("click", run);

  window.MELOVA_AUTO_CONFIG_ENGINE = {
    run,
    getState: () => ({ lastRun: state.lastRun, results: state.results })
  };
  // Initial discovery happens automatically when the page loads.
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run, { once: true });
  } else {
    run();
  }
})();
