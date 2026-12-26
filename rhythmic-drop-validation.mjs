import fs from "node:fs";
import assert from "node:assert/strict";
const root = new URL("../", import.meta.url);
const html = fs.readFileSync(new URL("index.html", root), "utf8");
const core = fs.readFileSync(new URL("engines/melova-core.js", root), "utf8");
const engine = fs.readFileSync(new URL("engines/melova-rhythmic-drop-engine.js", root), "utf8");
assert.match(html, /id="mixRhythmicDrop"/);
assert.match(html, /data-param="drop"/);
assert.match(html, /mixDropBpm/);
assert.match(html, /dropEngine\.scheduleGain/);
assert.match(core, /registerProcessor\(MELOVA_RHYTHMIC_DROP_ENGINE\)/);
assert.match(engine, /tempo-synchronised-instrument-cuts/);
assert.match(engine, /linearRampToValueAtTime/);

globalThis.window = {};
const { MELOVA_RHYTHMIC_DROP_ENGINE } = await import("../engines/melova-rhythmic-drop-engine.js");
const events = [];
const mockGain = {
  setValueAtTime: (value, time) => events.push(["set", value, time]),
  linearRampToValueAtTime: (value, time) => events.push(["ramp", value, time])
};
const result = MELOVA_RHYTHMIC_DROP_ENGINE.scheduleGain(mockGain, {
  baseGain: 0.8, duration: 8, bpm: 120, startAt: 0.5,
  gate: 0.5, depth: "hard", steps: [0, 4, 8, 12]
});
assert.equal(result.bpm, 120);
assert.equal(result.steps, 4);
assert.ok(events.length > 8, "gain automation events should be scheduled");
assert.ok(events.every(event => Number.isFinite(event[1]) && Number.isFinite(event[2])));
console.log("PASS — RHYTHMIC DROP UI, CORE registration and 16-step gain automation validation.");
