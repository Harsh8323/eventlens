import test from "node:test";
import assert from "node:assert/strict";
import { sampleReport } from "../app/sample-report";
import { iso, day } from "../server/analytics";

test("public demo follows today's date, filters events and keeps comparisons aligned", () => {
  const now = Date.now();
  const query = new URLSearchParams({
    start: iso(now - 29 * day),
    end: iso(now),
  });
  const all = sampleReport(query);
  assert.equal(all.current.series.length, 30);
  assert.ok(all.current.series[29].events > 0);
  assert.equal(all.previous.series[29].date, iso(now - 30 * day));
  assert.equal(
    all.current.events,
    all.current.series.reduce((n, d) => n + d.events, 0),
  );
  assert.ok(all.current.conversion > 0 && all.current.conversion < 100);
  assert.equal(all.current.funnel[0], all.current.visitors);
  assert.equal(all.recent.length, 100);
  assert.ok(all.recent.every((hit) => hit.project === "demo"));
  query.set("key", "device");
  query.set("value", "Mobile");
  const mobile = sampleReport(query);
  assert.ok(mobile.recent.every((hit) => hit.properties.device === "Mobile"));
  query.set("value", "Desktop");
  const desktop = sampleReport(query);
  assert.equal(
    desktop.current.events + mobile.current.events,
    all.current.events,
  );
  assert.equal(
    desktop.previous.events + mobile.previous.events,
    all.previous.events,
  );
  query.set("value", "Missing");
  const empty = sampleReport(query);
  assert.deepEqual(empty.current.funnel, [0, 0, 0, 0]);
  assert.equal(empty.current.conversion, 0);
});
