// Serve only the static app, never the book, local exports, backups or Git.
import { previewRequest } from "./family-preview.mjs";
import { familyPath } from "../src/family.mjs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const types = {
  html: "text/html",
  css: "text/css",
  mjs: "text/javascript",
  json: "application/json",
};
const allowed =
  /^\/(?:index\.html|config\.json|src\/(?:[a-z-]+\.mjs|style\.css)|content\/(?:pilot\.json|units\/u\d{2}\.json))$/;
const server = createServer(async (req, res) => {
  const path = req.url === "/" ? "/index.html" : req.url;
  if (path === familyPath)
    return previewRequest(req, res, server.address().port);
  if (req.method === "GET" && allowed.test(path)) {
    try {
      const file = await readFile(new URL(".." + path, import.meta.url));
      res.writeHead(200, {
        "Content-Type": types[path.split(".").pop()] + "; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      if (path === "/config.json")
        return res.end(
          JSON.stringify({ ...JSON.parse(file), familyPreview: true }),
        );
      return res.end(file);
    } catch {
      /* Missing static file. */
    }
  }
  res.writeHead(404);
  res.end();
});
server.listen(Number(process.argv[2] || 8180), "127.0.0.1", () => {
  console.log(`English Club · http://127.0.0.1:${server.address().port}/`);
});
