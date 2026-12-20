import { familyPath, validToken, validSummary } from "./family.mjs";

// A saved pilot sync address must never redirect parent credentials. The review
// server explicitly advertises its ephemeral, loopback-only simulation.
export function familyEndpoint(config, location) {
  if (
    config.familyPreview === true &&
    location.hostname === "127.0.0.1" &&
    location.protocol === "http:"
  )
    return { url: location.origin + familyPath, preview: true };
  if (
    config.releaseStatus === "approved" &&
    config.familyLogUrl === "https://eng-sync.t-jetka.workers.dev" &&
    location.origin === "https://tjetka.github.io"
  )
    return { url: config.familyLogUrl + familyPath, preview: false };
  return null;
}

async function request(endpoint, method, { auth, reader, summary } = {}) {
  if (!endpoint || (summary && !validSummary(summary)))
    throw new Error("Unavailable");
  const response = await fetch(endpoint.url, {
    method,
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(12000),
    headers: {
      ...(auth ? { Authorization: "Bearer " + auth } : {}),
      ...(reader ? { "X-Reader": reader } : {}),
      ...(summary ? { "Content-Type": "application/json" } : {}),
    },
    ...(summary ? { body: JSON.stringify(summary) } : {}),
  });
  if (!response.ok) {
    const failure = new Error("Logbook request failed");
    failure.status = response.status;
    throw failure;
  }
  if (response.status !== 204) return response.json();
}

export async function readParentLog(endpoint, reader) {
  if (!validToken(reader)) throw new Error("Invalid link");
  const data = await request(endpoint, "GET", { auth: reader });
  if (!validSummary(data)) throw new Error("Invalid log");
  return data;
}

// Keep only a fingerprint of acknowledged data. A failed PUT will be retried
// from IndexedDB after reconnect or a restart without duplicating history.
async function fingerprint(summary) {
  const bytes = new TextEncoder().encode(JSON.stringify(summary));
  const result = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(result)).join(".");
}
export function parentLink(endpoint, profile, storage = localStorage) {
  const slot =
    "club-parent:" + (endpoint.preview ? "preview:" : "live:") + profile;
  function saved() {
    try {
      const pair = JSON.parse(storage.getItem(slot));
      if (validToken(pair?.reader) && validToken(pair?.writer)) return pair;
    } catch {
      /* Invalid metadata cannot authorize an upload. */
    }
  }
  const save = (pair) => storage.setItem(slot, JSON.stringify(pair));
  return {
    reader: () => saved()?.reader,
    async connect(summary, code) {
      if (saved()) throw new Error("Already paired");
      const pair = await request(endpoint, "POST", { auth: code, summary });
      if (
        !validToken(pair?.reader) ||
        !validToken(pair?.writer) ||
        pair.reader === pair.writer
      )
        throw new Error("Invalid credentials");
      save({
        reader: pair.reader,
        writer: pair.writer,
        sent: await fingerprint(summary),
        created: Date.now(),
      });
    },
    async update(summary, force = false) {
      const pair = saved();
      if (!pair) return;
      const sent = await fingerprint(summary);
      if (!force && sent === pair.sent) return false;
      await request(endpoint, "PUT", {
        auth: pair.writer,
        reader: pair.reader,
        summary,
      });
      if (saved()?.reader === pair.reader) save({ ...pair, sent });
      return true;
    },
    async disconnect() {
      const pair = saved();
      if (!pair) return;
      try {
        await request(endpoint, "DELETE", {
          auth: pair.writer,
          reader: pair.reader,
        });
      } catch (error) {
        // A fresh KV record may take time to reach another region.
        // Keep the writer if revocation could not be confirmed.
        const expired = Date.now() - pair.created >= 180 * 86400000;
        if (error.status !== 404 || (!endpoint.preview && !expired))
          throw error;
      }
      if (saved()?.reader === pair.reader) storage.removeItem(slot);
    },
  };
}
