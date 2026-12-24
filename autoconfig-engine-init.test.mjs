import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const start = html.indexOf('bind("hubRunAutoConfig", "autoConfigBound"');
assert.notEqual(start, -1, "AUTO CONFIG click handler must exist");
const end = html.indexOf('\n  });', start);
assert.notEqual(end, -1, "AUTO CONFIG click handler must close");
const handler = html.slice(start, end);

test("AUTO CONFIG invokes central MELOVA ENGINE initialization directly from the user click", () => {
  const initCall = handler.indexOf("coreEngine.init()");
  const firstAwait = handler.indexOf("await loadEngine(");
  assert.notEqual(initCall, -1, "AUTO CONFIG must call the central engine init entry point");
  assert.notEqual(firstAwait, -1, "AUTO CONFIG must load its diagnostic module");
  assert.ok(initCall < firstAwait, "Web Audio init must be invoked before awaiting module downloads to preserve user activation");
});

test("AUTO CONFIG reports the actual central engine initialization result", () => {
  assert.match(handler, /coreInitResult/);
  assert.match(handler, /coreInit\.ok \? "INITIALISÉ" : "NON INITIALISÉ"/);
  assert.match(handler, /coreInit\.message/);
});
