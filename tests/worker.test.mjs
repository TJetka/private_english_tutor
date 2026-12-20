import {
  familyEndpoint,
  parentLink,
  readParentLog,
} from "../src/parent-log.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/index.mjs";
import { attempt } from "./helpers.mjs";
const endpoint = "https://worker.invalid/v2/p/aaaaaaaaaaaaaaaa";
class KV {
  constructor() {
    this.values = new Map();
    this.writes = 0;
  }
  async get(keys) {
    if (typeof keys === "string") return this.values.get(keys) ?? null;
    return new Map(
      keys.map((k) => [
        k,
        this.values.has(k) ? JSON.parse(this.values.get(k)) : null,
      ]),
    );
  }
  async put(key, value) {
    this.writes++;
    this.values.set(key, value);
  }
  async delete(key) {
    this.values.delete(key);
  }
  async list({ prefix, limit = 1000, cursor }) {
    const keys = [...this.values.keys()]
      .filter((k) => k.startsWith(prefix))
      .sort();
    const offset = Number(cursor || 0);
    return {
      keys: keys.slice(offset, offset + limit).map((name) => ({ name })),
      list_complete: keys.length <= offset + limit,
      cursor: String(offset + limit),
    };
  }
}
const post = (events) =>
  new Request(endpoint, {
    method: "POST",
    body: JSON.stringify({ events }),
    headers: { "Content-Type": "application/json" },
  });
test("POST/GET smoke with isolated KV preserves events and CORS", async () => {
  const kv = new KV(),
    e = attempt(),
    write = await worker.fetch(post([e]), { PROGRESS: kv });
  assert.equal(write.status, 200);
  assert.deepEqual((await write.json()).accepted, [e.id]);
  const read = await worker.fetch(new Request(endpoint), {
    PROGRESS: kv,
  });
  assert.deepEqual((await read.json()).events, [e]);
  assert.equal(read.headers.get("Access-Control-Allow-Origin"), "*");
});
test("idempotent retry does not write the event again", async () => {
  const kv = new KV(),
    e = attempt();
  await worker.fetch(post([e]), { PROGRESS: kv });
  await worker.fetch(post([e]), { PROGRESS: kv });
  assert.equal(kv.writes, 1);
});
test("concurrent device events preserve both records", async () => {
  const kv = new KV(),
    a = attempt(),
    b = attempt({ correct: false });
  await Promise.all([
    worker.fetch(post([a]), { PROGRESS: kv }),
    worker.fetch(post([b]), { PROGRESS: kv }),
  ]);
  assert.equal(
    (await (await worker.fetch(new Request(endpoint), { PROGRESS: kv })).json())
      .events.length,
    2,
  );
});
test("conflicts or malformed events cannot overwrite prior attempts", async () => {
  const kv = new KV(),
    e = attempt();
  await worker.fetch(post([e]), { PROGRESS: kv });
  assert.equal(
    (
      await worker.fetch(post([{ ...e, correct: false }]), {
        PROGRESS: kv,
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await worker.fetch(post([{ ...e, correct: "yes" }]), {
        PROGRESS: kv,
      })
    ).status,
    400,
  );
  assert.equal(kv.writes, 1);
});
test("missing binding fails explicitly and OPTIONS is supported", async () => {
  assert.equal((await worker.fetch(new Request(endpoint), {})).status, 503);
  const r = await worker.fetch(
    new Request(endpoint, { method: "OPTIONS" }),
    {},
  );
  assert.equal(r.status, 204);
  assert.ok(r.headers.get("Access-Control-Allow-Methods").includes("POST"));
});
test("storage failure never acknowledges a partial batch as complete", async () => {
  const kv = new KV();
  kv.put = async () => {
    throw new Error("quota");
  };
  assert.equal(
    (await worker.fetch(post([attempt()]), { PROGRESS: kv })).status,
    503,
  );
});
test("reads do not include another learner profile", async () => {
  const kv = new KV();
  await worker.fetch(post([attempt()]), { PROGRESS: kv });
  const r = await worker.fetch(
    new Request(endpoint.replace("aaaaaaaaaaaaaaaa", "bbbbbbbbbbbbbbbb")),
    { PROGRESS: kv },
  );
  assert.deepEqual((await r.json()).events, []);
});
test("legacy progress, reports and backups continue through the same service", async () => {
  const kv = new KV(),
    env = { PROGRESS: kv };
  const legacyUrl = endpoint.replace("/v2", "");
  const snapshot = {
    name: "Demo",
    items: { hello: { box: 1, ok: 2, bad: 0 } },
    dev: "deviceaa",
    dates: ["2026-09-27"],
    rev: 1,
    xp: 20,
  };
  const put = () =>
    worker.fetch(
      new Request(legacyUrl, { method: "PUT", body: JSON.stringify(snapshot) }),
      env,
    );
  assert.equal((await put()).status, 200);
  assert.equal((await put()).status, 200);
  const saved = await (await worker.fetch(new Request(legacyUrl), env)).json();
  assert.equal(saved.items.hello.ok, 2);
  const report = await worker.fetch(new Request(legacyUrl + "/report"), env);
  assert.equal(report.status, 200);
  assert.match(await report.text(), /PROGRESS REPORT/);
  const backups = await (
    await worker.fetch(new Request(legacyUrl.replace("/p/", "/b/")), env)
  ).json();
  assert.ok(backups.slots.some((s) => !s.empty));
  const cors = await worker.fetch(
    new Request(legacyUrl, { method: "OPTIONS" }),
    env,
  );
  assert.ok(cors.headers.get("Access-Control-Allow-Methods").includes("PUT"));
});
test("v2 reads and writes leave every legacy shard and backup unchanged", async () => {
  const kv = new KV(),
    env = { PROGRESS: kv };
  const oldKeys = ["d:aaaaaaaaaaaaaaaa:deviceaa", "b:aaaaaaaaaaaaaaaa:0"];
  for (const key of oldKeys)
    kv.values.set(
      key,
      JSON.stringify({ items: { hello: { box: 1 } }, rev: 1 }),
    );
  const before = oldKeys.map((key) => kv.values.get(key));
  const e = attempt();
  await worker.fetch(post([e]), env);
  assert.deepEqual(
    (await (await worker.fetch(new Request(endpoint), env)).json()).events,
    [e],
  );
  assert.deepEqual(
    oldKeys.map((key) => kv.values.get(key)),
    before,
  );
});
test("legacy backup restore never deletes pilot events in the shared namespace", async () => {
  const kv = new KV(),
    env = { PROGRESS: kv },
    e = attempt();
  await worker.fetch(post([e]), env);
  const snapshot = JSON.stringify({ items: { hello: { box: 1 } }, rev: 1 });
  kv.values.set("d:aaaaaaaaaaaaaaaa:deviceaa", snapshot);
  kv.values.set("b:aaaaaaaaaaaaaaaa:0", snapshot);
  const restoreUrl = endpoint.replace("/v2/p/", "/b/") + "/0";
  assert.equal(
    (await worker.fetch(new Request(restoreUrl, { method: "PUT" }), env))
      .status,
    200,
  );
  assert.deepEqual(
    (await (await worker.fetch(new Request(endpoint), env)).json()).events,
    [e],
  );
});

const familyURL = "https://worker.invalid/v2/family";
const setupCode = "synthetic-local-setup-for-tests-only";
const familyOrigin = "https://tjetka.github.io";
const sample = {
  alias: "Fox",
  rows: [
    {
      unitId: "u10",
      day: "2026-12-20",
      total: 15,
      independent: 12,
      helped: 2,
      missed: 1,
      activeMs: 544222,
    },
  ],
};
function requestFamily(
  env,
  method,
  credential,
  body,
  reader,
  origin = familyOrigin,
) {
  return worker.fetch(
    new Request(familyURL, {
      method,
      headers: {
        Origin: origin,
        "Content-Type": "application/json",
        ...(credential ? { Authorization: "Bearer " + credential } : {}),
        ...(reader ? { "X-Reader": reader } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    }),
    env,
  );
}
const familyEnv = () => ({ PROGRESS: new KV(), PARENT_SETUP_CODE: setupCode });
test("family log requires explicit enrollment and never accepts public results", async () => {
  const env = familyEnv();
  assert.equal(
    (await requestFamily({ PROGRESS: env.PROGRESS }, "POST", setupCode, sample))
      .status,
    503,
  );
  assert.equal((await requestFamily(env, "POST", null, sample)).status, 403);
  assert.equal(
    (await requestFamily(env, "POST", "incorrect", sample)).status,
    403,
  );
  assert.equal(
    (
      await requestFamily(
        env,
        "POST",
        setupCode,
        sample,
        null,
        "https://other.invalid",
      )
    ).status,
    403,
  );
  assert.equal((await requestFamily(env, "GET")).status, 403);
  assert.equal((await requestFamily(env, "PUT", null, sample)).status, 403);
  assert.equal((await requestFamily(env, "PATCH")).status, 405);
  const preflight = await requestFamily(env, "OPTIONS");
  assert.equal(preflight.status, 204);
  assert.equal(
    preflight.headers.get("Access-Control-Allow-Origin"),
    familyOrigin,
  );
  assert.equal(env.PROGRESS.writes, 0);
});
test("parent bookmark is read-only, scoped, refreshable and revocable", async () => {
  const env = familyEnv();
  const created = await requestFamily(env, "POST", setupCode, {
    alias: "Fox",
    rows: [],
  });
  assert.equal(created.status, 201);
  const { reader, writer } = await created.json();
  assert.ok(reader.length === 64 && writer.length === 64 && reader !== writer);
  const second = await (
    await requestFamily(env, "POST", setupCode, { alias: "Owl", rows: [] })
  ).json();
  for (const secret of [reader, writer, setupCode])
    assert.ok(!JSON.stringify([...env.PROGRESS.values]).includes(secret));
  for (const verb of ["PUT", "DELETE"]) {
    assert.equal(
      (await requestFamily(env, verb, reader, sample, reader)).status,
      403,
    );
    assert.equal(
      (await requestFamily(env, verb, second.writer, sample, reader)).status,
      403,
    );
  }
  assert.equal((await requestFamily(env, "GET", writer)).status, 404);
  assert.equal(
    (await requestFamily(env, "PUT", writer, sample, reader)).status,
    204,
  );
  const result = await requestFamily(env, "GET", reader);
  assert.equal(result.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(await result.json(), sample);
  assert.deepEqual(
    await (await worker.fetch(new Request(endpoint), env)).json(),
    { schemaVersion: 2, events: [], cursor: "" },
  );
  assert.equal(
    (await requestFamily(env, "DELETE", writer, undefined, reader)).status,
    204,
  );
  assert.equal((await requestFamily(env, "GET", reader)).status, 404);
  assert.equal(
    (await requestFamily(env, "PUT", writer, sample, reader)).status,
    404,
  );
  assert.deepEqual(
    await (await requestFamily(env, "GET", second.reader)).json(),
    { alias: "Owl", rows: [] },
  );
});
test("family storage rejects malformed, oversize and extra data, including raw answers", async () => {
  const env = familyEnv();
  const [row] = sample.rows;
  for (const data of [
    { ...sample, profileKey: "synthetic" },
    { ...sample, alias: "<script>" },
    { ...sample, alias: "x".repeat(5000) },
    { ...sample, rows: [row, row] },
    { ...sample, rows: Array(13).fill(row) },
    ...[
      { unitId: "u08" },
      { day: "2026-02-31" },
      { total: 3, independent: 0 },
      { independent: -1 },
      { activeMs: 0.1 },
      { missed: 3 },
      { answer: "typed" },
    ].map((changes) => ({ ...sample, rows: [{ ...row, ...changes }] })),
  ])
    assert.equal(
      (await requestFamily(env, "POST", setupCode, data)).status,
      400,
    );
  assert.equal(env.PROGRESS.writes, 0);
  const { reader, writer } = await (
    await requestFamily(env, "POST", setupCode, sample)
  ).json();
  assert.equal(
    (await requestFamily(env, "PUT", writer, { ...sample, note: "no" }, reader))
      .status,
    400,
  );
  assert.deepEqual(
    await (await requestFamily(env, "GET", reader)).json(),
    sample,
  );
});

test("parent client retries an offline finish once, isolates players and never sends learner credentials", async (t) => {
  const env = familyEnv();
  const storage = new Map();
  const local = {
    getItem: (k) => storage.get(k) ?? null,
    setItem: (k, v) => storage.set(k, v),
    removeItem: (k) => storage.delete(k),
  };
  const target = { url: familyURL, preview: false };
  const link = parentLink(target, "synthetic-profile", local);
  let offline = false,
    requests = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    requests++;
    assert.equal(url, familyURL);
    assert.equal(options.credentials, "omit");
    assert.equal(options.redirect, "error");
    assert.ok(!JSON.stringify(options).includes("synthetic-profile"));
    if (offline) throw new Error("Offline");
    return worker.fetch(new Request(url, options), env);
  });
  const empty = { alias: "Fox", rows: [] };
  await link.update(sample);
  assert.equal(requests, 0);
  await link.connect(empty, setupCode);
  assert.ok(!JSON.stringify([...storage]).includes(setupCode));
  assert.equal(parentLink(target, "another-player", local).reader(), undefined);
  const reader = link.reader();
  assert.deepEqual(await readParentLog(target, reader), empty);
  offline = true;
  await assert.rejects(link.update(sample));
  await assert.rejects(link.disconnect());
  assert.ok(link.reader() === reader);
  offline = false;
  const restarted = parentLink(target, "synthetic-profile", local);
  assert.equal(await restarted.update(sample), true);
  const count = requests;
  assert.equal(await restarted.update(sample), false);
  assert.equal(requests, count);
  assert.deepEqual(await readParentLog(target, reader), sample);
  await restarted.disconnect();
  assert.equal(link.reader(), undefined);
  await assert.rejects(readParentLog(target, reader));
});
test("family log stays off in review or on an unexpected host, regardless of pilot settings", () => {
  const site = new URL("https://tjetka.github.io/private_english_tutor/");
  const local = new URL("http://127.0.0.1:8180/");
  const config = {
    familyLogUrl: "https://eng-sync.t-jetka.workers.dev",
    releaseStatus: "approved",
  };
  assert.ok(familyEndpoint(config, site));
  assert.equal(
    familyEndpoint(
      { ...config, releaseStatus: "parent-review-required" },
      site,
    ),
    null,
  );
  assert.equal(
    familyEndpoint({ ...config, familyLogUrl: "https://other.invalid" }, site),
    null,
  );
  assert.equal(familyEndpoint(config, local), null);
  assert.equal(familyEndpoint({ familyPreview: true }, site), null);
  assert.deepEqual(familyEndpoint({ familyPreview: true }, local), {
    url: local.origin + "/v2/family",
    preview: true,
  });
});
