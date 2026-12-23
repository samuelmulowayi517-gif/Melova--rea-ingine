import { testConnections, STATUS } from "../src/connection-test-engine.js";

const report = await testConnections({
  environment: "local-test",
  connections: [
    { id: "ok", from: "A", to: "B", probe: async () => ({ ok: true }) },
    { id: "bad", from: "B", to: "C", probe: async () => ({ ok: false, message: "Route indisponible" }) },
    { id: "missing", from: "C", to: "D" },
  ],
});

if (report.counts.PASS !== 1) throw new Error("PASS count incorrect");
if (report.counts.BLOCKED !== 1) throw new Error("BLOCKED count incorrect");
if (report.counts.NOT_TESTED !== 1) throw new Error("NOT_TESTED count incorrect");
if (report.productionAllowed !== false) throw new Error("Production must remain blocked");
if (report.security.secretsExposed !== false) throw new Error("Security flag incorrect");
console.log("MELOVA CONNECTION TEST ENGINE: tests passed");
