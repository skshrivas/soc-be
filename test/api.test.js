import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

const dbPath = process.env.DATABASE_PATH || `${process.cwd()}/data/alerts.db`;
process.env.DATABASE_PATH = dbPath;
process.env.NODE_ENV = "test";

const [{ openDb, ensureAnalystUser }, { createApp }] = await Promise.all([
  import("../src/db.js"),
  import("../src/app.js"),
]);

const db = openDb();
ensureAnalystUser(db, "analyst", "changeme");

const app = createApp({
  db,
  corsOrigin: "http://localhost:3000",
  sessionSecret: "test-secret",
  isProd: false,
});

test("rejects unauthorized access to protected routes", async () => {
  const res = await request(app).get("/alerts");
  assert.equal(res.status, 401);
  assert.equal(res.body.error, "Unauthorized");
});

test("supports login session and /me", async () => {
  const agent = request.agent(app);
  const login = await agent.post("/login").send({ username: "analyst", password: "changeme" });
  assert.equal(login.status, 200);
  assert.equal(login.body.ok, true);

  const me = await agent.get("/me");
  assert.equal(me.status, 200);
  assert.equal(me.body.username, "analyst");
});

test("returns alert stats including trend data", async () => {
  const agent = request.agent(app);
  await agent.post("/login").send({ username: "analyst", password: "changeme" });

  const stats = await agent.get("/alerts/stats");
  assert.equal(stats.status, 200);
  assert.equal(typeof stats.body.total, "number");
  assert.equal(typeof stats.body.bySeverity, "object");
  assert.equal(typeof stats.body.byCategory, "object");
  assert.equal(typeof stats.body.byStatus, "object");
  assert.equal(typeof stats.body.byDay, "object");
});

test("returns paginated alerts list with metadata", async () => {
  const agent = request.agent(app);
  await agent.post("/login").send({ username: "analyst", password: "changeme" });

  const list = await agent.get("/alerts").query({ page: 1, limit: 5, sort: "timestamp", order: "desc" });
  assert.equal(list.status, 200);
  assert.equal(Array.isArray(list.body.data), true);
  assert.equal(list.body.data.length <= 5, true);
  assert.equal(list.body.meta.page, 1);
  assert.equal(list.body.meta.limit, 5);
  assert.equal(typeof list.body.meta.total, "number");
});

test("validates patch payload for severity", async () => {
  const agent = request.agent(app);
  await agent.post("/login").send({ username: "analyst", password: "changeme" });

  const list = await agent.get("/alerts").query({ limit: 1 });
  assert.equal(list.status, 200);
  assert.equal(list.body.data.length > 0, true);
  const id = list.body.data[0].id;

  const badPatch = await agent.patch(`/alerts/${encodeURIComponent(id)}`).send({ severity: "urgent" });
  assert.equal(badPatch.status, 400);
  assert.equal(badPatch.body.error, "invalid severity");
});
