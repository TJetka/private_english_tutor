import { validSummary, validToken } from "../src/family.mjs";

const hex = (bytes) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const token = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const digest = async (value) =>
  hex(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
    ),
  );
const maxBytes = 4096;
const expires = { expirationTtl: 180 * 86400 };

async function readSummary(request) {
  if (
    !request.body ||
    request.headers.get("Content-Type")?.split(";")[0] !== "application/json"
  )
    return null;
  const stream = request.body.getReader();
  const buffer = new Uint8Array(maxBytes);
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await stream.read();
      if (done) break;
      if (length + value.length > maxBytes) {
        await stream.cancel();
        return null;
      }
      buffer.set(value, length);
      length += value.length;
    }
    const data = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(
        buffer.subarray(0, length),
      ),
    );
    return validSummary(data) ? data : null;
  } catch {
    return null;
  }
}

// The read link identifies a single snapshot. Its independent write credential
// stays in the enrolled browser. No legacy profile route can list these keys.
export async function familyRequest(request, env) {
  const origin = env.FAMILY_ORIGIN || "https://tjetka.github.io";
  const headers = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Authorization,Content-Type,X-Reader",
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
  };
  const reply = (status, data = {}) =>
    new Response(status === 204 ? null : JSON.stringify(data), {
      status,
      headers,
    });
  const method = request.method;
  if (request.headers.has("Origin") && request.headers.get("Origin") !== origin)
    return reply(403);
  if (method === "OPTIONS") return reply(204);
  if (!["GET", "POST", "PUT", "DELETE"].includes(method)) return reply(405);
  const kv = env.PROGRESS;
  if (!kv) return reply(503);
  const bearer = /^Bearer (\S+)$/.exec(
    request.headers.get("Authorization") || "",
  )?.[1];
  try {
    if (method === "POST") {
      const code = env.PARENT_SETUP_CODE;
      if (typeof code !== "string" || !/^[!-~]{24,128}$/.test(code))
        return reply(503);
      if (
        !bearer ||
        bearer.length > 128 ||
        (await digest(bearer)) !== (await digest(code))
      )
        return reply(403);
      const summary = await readSummary(request);
      if (!summary) return reply(400);
      const reader = token(),
        writer = token();
      const prefix = "family:" + (await digest(reader));
      await kv.put(prefix + ":summary", JSON.stringify(summary), expires);
      await kv.put(prefix + ":access", await digest(writer), expires);
      return reply(201, { reader, writer });
    }
    const reader = method === "GET" ? bearer : request.headers.get("X-Reader");
    if (!validToken(reader) || !validToken(bearer)) return reply(403);
    const prefix = "family:" + (await digest(reader));
    const access = await kv.get(prefix + ":access");
    if (!access) return reply(404);
    if (method === "GET") {
      const data = JSON.parse(await kv.get(prefix + ":summary"));
      return validSummary(data) ? reply(200, data) : reply(503);
    }
    if (access !== (await digest(bearer))) return reply(403);
    if (method === "DELETE") {
      // A late PUT can never restore the access record.
      await kv.delete(prefix + ":access");
      await kv.delete(prefix + ":summary");
      return reply(204);
    }
    const data = await readSummary(request);
    if (!data) return reply(400);
    await kv.put(prefix + ":summary", JSON.stringify(data), expires);
    return reply(204);
  } catch {
    return reply(503);
  }
}
