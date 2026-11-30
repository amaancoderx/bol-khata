// Bol Khata server: no dependencies, no keys needed. Serves the app and a small JSON API.
//   node server.js            -> http://localhost:3000

"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const store = require("./src/store");
const { turn } = require("./src/dialog");

const PORT = Number(process.env.PORT || 3000);
const PUBLIC = path.join(__dirname, "public");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".json": "application/json", ".webmanifest": "application/manifest+json" };

function send(res, code, body, type = "application/json") {
  res.writeHead(code, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(type === "application/json" ? JSON.stringify(body) : body);
}

function readBody(req, limit = 15 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) { reject(new Error("too large")); req.destroy(); }
      else chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

/**
 * Optional: a forwarded call recording is transcribed by Sarvam (Indian-language speech to text). Live speech in the
 * app uses the browser's own recognition and needs no key; this one route shows "key not set" without SARVAM_API_KEY.
 */
async function transcribe(req, res) {
  const key = process.env.SARVAM_API_KEY;
  if (!key) return send(res, 503, { error: "key not set", detail: "Set SARVAM_API_KEY in .env to transcribe call recordings. Live voice works without it." });
  const audio = await readBody(req);
  const form = new FormData();
  form.append("file", new Blob([audio], { type: req.headers["content-type"] || "audio/mpeg" }), "call.mp3");
  form.append("model", process.env.SARVAM_STT_MODEL || "saarika:v2.5");
  form.append("language_code", "unknown");
  const r = await fetch("https://api.sarvam.ai/speech-to-text", { method: "POST", headers: { "api-subscription-key": key }, body: form });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) return send(res, 502, { error: "transcription failed", detail: body });
  return send(res, 200, { text: body.transcript || "" });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  try {
    if (url.pathname === "/api/say" && req.method === "POST") {
      const { text, state } = JSON.parse((await readBody(req, 64 * 1024)).toString() || "{}");
      if (!text || typeof text !== "string") return send(res, 400, { error: "text is required" });
      return send(res, 200, turn(text.slice(0, 500), state || { mode: "idle" }));
    }
    if (url.pathname === "/api/khata" && req.method === "GET") {
      const d = store.load();
      const today = new Date().toISOString().slice(0, 10);
      return send(res, 200, { shop: d.shop, parties: d.parties, entries: d.entries.filter((e) => !e.removed).slice(-50).reverse(), today: store.summary(today), dues: store.dues() });
    }
    if (url.pathname === "/api/transcribe" && req.method === "POST") return await transcribe(req, res);
    if (url.pathname === "/api/reset" && req.method === "POST") { store.reset(); return send(res, 200, { ok: true }); }
    if (url.pathname === "/health") return send(res, 200, { ok: true });

    // The app itself.
    const file = path.normalize(path.join(PUBLIC, url.pathname === "/" ? "index.html" : url.pathname));
    if (!file.startsWith(PUBLIC)) return send(res, 403, "Forbidden", "text/plain");
    fs.readFile(file, (err, data) => {
      if (err) return send(res, 404, "Not found", "text/plain");
      send(res, 200, data, TYPES[path.extname(file)] || "application/octet-stream");
    });
  } catch (e) {
    send(res, 500, { error: "something went wrong", detail: String(e.message || e) });
  }
});

if (require.main === module) {
  store.load();
  server.listen(PORT, () => console.log(`Bol Khata is running on http://localhost:${PORT}`));
}

module.exports = { server };
