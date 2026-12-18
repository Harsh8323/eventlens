import { test } from "node:test";
import assert from "node:assert/strict";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { MongoClient } from "mongodb";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { webcrypto } from "node:crypto";
import { reached, iso, day } from "../server/analytics";

test("funnel respects order, intervening events and repeated steps", () => {
  assert.equal(reached(["b", "a", "x", "b"], ["a", "b", "b"]), 2);
  assert.equal(reached(["b", "a", "x", "b", "b"], ["a", "b", "b"]), 3);
  assert.equal(reached(["b"], ["a", "b"]), 0);
});

import type { Message } from "../server/mail";

test("SDK, ingestion, filters, previous period and project isolation", async (t) => {
  const { createApp } = await import("../server/app");
  const mongo = await MongoMemoryServer.create({
    instance: {launchTimeout:90000},
    binary: { version: "8.0.12" },
  });
  t.after(() => mongo.stop().then(() => {}));
  const client = await new MongoClient(mongo.getUri()).connect();
  t.after(() => client.close());
  const db = client.db("test");
  const mailbox: Message[] = [];
  const app = await createApp(
    db,
    false,
    async (msg) => {
      mailbox.push(msg);
    },
    { service: 16, project: 12, visitor: 5 },
  );
  const server = app.listen(0, "127.0.0.1");
  t.after(() => {
    server.close();
  });
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw Error();
  const base = "http://127.0.0.1:" + address.port;
  let cookie = "";
  const send = (
    path: string,
    body: unknown,
    method = "POST",
    session = cookie,
  ) =>
    fetch(base + "/api/" + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-EventLens": "dashboard",
        Cookie: session,
      },
      body: JSON.stringify(body),
    });
  const get = (path: string, session = cookie) =>
    fetch(base + "/api/" + path, { headers: { Cookie: session } });
  const credentials = {
    username: "Alice",
    email: "alice@example.com",
    password: "a-long-test-password",
  };
  const token = (response: Response) =>
    response.headers.get("set-cookie")!.split(";")[0];
  assert.equal((await get("projects")).status, 401);
  assert.equal((await send("projects", { name: "test" })).status, 401);
  assert.equal(
    (await send("auth/register", { ...credentials, password: "short" })).status,
    400,
  );
  const signup = await send("auth/register", credentials);
  assert.equal(signup.status, 200);
  assert.match(signup.headers.get("set-cookie")!, /HttpOnly.*SameSite=Strict/i);
  cookie = token(signup);
  const sessionInfo = await (await get("auth/session")).json();
  assert.equal(sessionInfo.username, "alice");
  assert.equal(sessionInfo.email, "alice@example.com");
  assert.equal(sessionInfo.verified, false);
  assert.equal((await get("projects")).status, 403);
  assert.equal((await send("auth/verify", { code: "0000000000000000" })).status, 400);
  const aliceVerify = mailbox.find(
    (m) => m.username === "alice" && m.purpose === "verify",
  );
  assert.ok(aliceVerify);
  assert.equal((await send("auth/verify", { code: aliceVerify.code })).status, 204);
  assert.equal((await (await get("auth/session")).json()).verified, true);
  assert.equal(
    (
      await send(
        "auth/register",
        { ...credentials, username: "alice" },
        "POST",
        "",
      )
    ).status,
    409,
  );
  assert.equal(
    (
      await fetch(base + "/api/projects", {
        method: "POST",
        headers: { Cookie: cookie, "Content-Type": "application/json" },
        body: "{}",
      })
    ).status,
    403,
  );
  const project = (await (await send("projects", { name: "A" })).json())._id;
  const other = (await (await send("projects", { name: "B" })).json())._id;
  assert.equal(
    (await send("projects/" + project, { steps: ["a", "b"] }, "PUT")).status,
    200,
  );
  const window = {
    localStorage: { getItem: () => null, setItem: () => {} },
    analytics: { track: async (_: string, _p: object) => {} },
  };
  let time = Date.now();
  runInNewContext(readFileSync("public/analytics.js", "utf8"), {
    window,
    document: {
      currentScript: { dataset: { project }, src: base + "/analytics.js" },
    },
    URL,
    fetch,
    crypto: webcrypto,
    Date: { now: () => time },
  });
  const first = window.analytics.track("a", { n: 1 });
  time += 1800000;
  await Promise.all([first, window.analytics.track("b", { n: 1 })]);
  const hit = { project, visitor: "v2", session: "s", name: "b" };
  await send("track", hit);
  await send("track", { ...hit, name: "a" });
  await send("track", { ...hit, project: other });
  assert.equal(
    (await send("track", { ...hit, properties: { $bad: 1 } })).status,
    400,
  );
  await db
    .collection("events")
    .insertOne({ ...hit, at: new Date(Date.now() - day) });
  const date = iso(Date.now());
  const report = async (extra = "") =>
    (
      await get(
          "report?project=" +
          project +
          "&start=" +
          date +
          "&end=" +
          date +
          extra,
      )
    ).json();
  const { current, previous } = await report();
  assert.equal(current.visitors, 2);
  assert.equal(current.sessions, 3);
  assert.equal(current.events, 4);
  assert.equal(current.conversion, 50);
  assert.equal(previous.events, 1);
  assert.deepEqual(current.funnel, [2, 1]);
  assert.deepEqual((await report("&key=n&value=1")).current.funnel, [1, 1]);
  const bob = token(
    await send(
      "auth/register",
      { ...credentials, username: "bob", email: "bob@example.com" },
      "POST",
      "",
    ),
  );
  const bobVerify = mailbox.find(
    (m) => m.username === "bob" && m.purpose === "verify",
  );
  assert.ok(bobVerify);
  assert.equal(
    (await send("auth/verify", { code: bobVerify.code }, "POST", bob)).status,
    204,
  );
  const carol = token(
    await send(
      "auth/register",
      { ...credentials, username: "carol", email: "bob@example.com" },
      "POST",
      "",
    ),
  );
  const carolDup = mailbox.find(
    (m) => m.username === "carol" && m.purpose === "verify",
  );
  assert.ok(carolDup);
  assert.equal(
    (await send("auth/verify", { code: carolDup.code }, "POST", carol)).status,
    409,
  );
  assert.equal(
    (await send("auth/resend", { email: "carol@example.com" }, "POST", carol)).status,
    204,
  );
  const carolVerify = mailbox.findLast(
    (m) => m.username === "carol" && m.purpose === "verify",
  );
  assert.ok(carolVerify);
  assert.equal(
    (await send("auth/verify", { code: carolVerify.code }, "POST", carol)).status,
    204,
  );
  const path = "projects/" + project;
  const reportPath =
    "report?project=" + project + "&start=" + date + "&end=" + date;
  const grant = (role: string, session = cookie, username = "bob") =>
    send(path + "/members", { username, role }, "PUT", session);
  const edit = () => send(path, { steps: ["x", "y"] }, "PUT", bob);
  assert.equal((await get(reportPath, "")).status, 401);
  assert.deepEqual(await (await get("projects", bob)).json(), []);
  assert.equal((await get(reportPath, bob)).status, 404);
  assert.equal((await edit()).status, 403);
  assert.equal((await grant("editor", bob)).status, 403);
  assert.equal((await grant("owner")).status, 400);
  assert.equal((await grant("remove", cookie, "alice")).status, 400);
  assert.equal((await grant("viewer")).status, 204);
  const shared = await (await get("projects", bob)).json();
  assert.equal(shared.length, 1);
  assert.equal(shared[0].role, "viewer");
  assert.equal(shared[0].members, undefined);
  assert.equal((await get(reportPath, bob)).status, 200);
  assert.equal((await edit()).status, 403);
  assert.equal((await grant("editor")).status, 204);
  assert.equal((await edit()).status, 200);
  assert.equal((await grant("viewer", bob)).status, 403);
  assert.equal((await grant("viewer")).status, 204);
  assert.equal((await edit()).status, 403);
  assert.equal((await grant("remove")).status, 204);
  assert.equal((await get(reportPath, bob)).status, 404);
  assert.equal((await send("auth/logout", {})).status, 204);
  assert.equal((await get("projects")).status, 401);
  assert.equal(
    (await send("auth/login", { ...credentials, password: "wrong-password" }))
      .status,
    401,
  );
  const login = await send("auth/login", credentials);
  assert.equal(login.status, 200);
  const activeSession = token(login);
  assert.notEqual(activeSession, cookie);
  assert.equal((await get(reportPath, activeSession)).status, 200);

  assert.equal(
    (await send("auth/forgot", { email: credentials.email }, "POST", "")).status,
    202,
  );
  let resetMsg: Message | undefined;
  for (let i = 0; i < 50 && !resetMsg; i++) {
    resetMsg = mailbox.findLast(
      (m) => m.username === "alice" && m.purpose === "reset",
    );
    if (!resetMsg) await new Promise((r) => setTimeout(r, 20));
  }
  assert.ok(resetMsg);
  const newPassword = "a-new-strong-test-password";
  assert.equal(
    (
      await send(
        "auth/reset",
        { email: credentials.email, code: "0000000000000000", password: newPassword },
        "POST",
        "",
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await send(
        "auth/reset",
        { email: credentials.email, code: resetMsg.code, password: newPassword },
        "POST",
        "",
      )
    ).status,
    204,
  );
  assert.equal(
    (
      await send(
        "auth/reset",
        { email: credentials.email, code: resetMsg.code, password: newPassword },
        "POST",
        "",
      )
    ).status,
    400,
  );
  assert.equal((await get(reportPath, activeSession)).status, 401);
  assert.equal((await send("auth/login", credentials, "POST", "")).status, 401);
  const relogin = await send(
    "auth/login",
    { username: credentials.username, password: newPassword },
    "POST",
    "",
  );
  assert.equal(relogin.status, 200);
  assert.equal((await get(reportPath, token(relogin))).status, 200);

  await db
    .collection("sessions")
    .updateMany({}, { $set: { expires: new Date(0) } });
  assert.equal((await get("projects", token(relogin))).status, 401);

  // Visitor, project, and service ingestion rate limits plus SDK backoff.
  for (let i = 0; i < 5; i++) {
    assert.equal(
      (await send("track", { project, visitor: "v3", session: "s", name: "a" }, "POST", "")).status,
      201,
    );
  }
  const limited = await send("track", { project, visitor: "v3", session: "s", name: "a" }, "POST", "");
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get("Retry-After")) > 0);
  assert.equal((await limited.json()).error, "Event limit reached");
  assert.equal(await window.analytics.track("a", {}), true);
  for (let i = 0; i < 3; i++) await window.analytics.track("a", {});
  assert.equal(await window.analytics.track("a", {}), false);
  assert.equal(await window.analytics.track("a", {}), false);
  time += 61000;
  let serviceLimited = 0;
  for (let i = 0; i < 5; i++) {
    serviceLimited = (
      await send(
        "track",
        { project: other, visitor: "v4", session: "s", name: "a" },
        "POST",
        "",
      )
    ).status;
    if (serviceLimited === 429) break;
  }
  assert.equal(serviceLimited, 429);
});
