import { Readable } from "node:stream";
import { randomBytes } from "node:crypto";
import { familyRequest } from "../worker/family.mjs";
import { familyPath } from "../src/family.mjs";

// A separate, ephemeral store for local review. Only this loopback origin
// can create a preview link without the production family setup code.
const records = new Map();
const code = randomBytes(32).toString("hex");
const kv = {
  get: (k) => records.get(k) ?? null,
  put: (k, v) => records.set(k, v),
  delete: (k) => records.delete(k),
};
export async function previewRequest(req, res, port) {
  const host = "127.0.0.1:" + port;
  const origin = "http://" + host;
  if (
    req.headers.host !== host ||
    (req.method !== "GET" && req.headers.origin !== origin)
  ) {
    res.writeHead(403);
    return res.end();
  }
  try {
    const headers = new Headers(req.headers);
    if (req.method === "POST") headers.set("Authorization", "Bearer " + code);
    const request = new Request(origin + familyPath, {
      method: req.method,
      headers,
      ...(["POST", "PUT"].includes(req.method)
        ? { body: Readable.toWeb(req), duplex: "half" }
        : {}),
    });
    const response = await familyRequest(request, {
      PROGRESS: kv,
      PARENT_SETUP_CODE: code,
      FAMILY_ORIGIN: origin,
    });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
  } catch {
    res.writeHead(500);
    res.end();
  }
}
