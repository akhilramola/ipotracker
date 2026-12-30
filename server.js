const http = require("http");
const fs = require("fs");
const path = require("path");
const handler = require("./api/index.js");

const ROOT = __dirname;
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".pdf": "application/pdf",
};

const server = http.createServer(async (req, res) => {
  const handled = await handler(req, res);
  if (handled) return;

  const urlObj = new URL(req.url, `http://${req.headers.host}`);
  let reqPath = decodeURIComponent(urlObj.pathname);
  if (reqPath === "/") reqPath = "/index.html";
  const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(ROOT, safePath);

  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      if (!path.extname(safePath)) {
        fs.readFile(path.join(ROOT, "index.html"), (readErr, data) => {
          if (readErr) {
            res.writeHead(404);
            res.end("Not found");
            return;
          }
          res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
          res.end(data);
        });
        return;
      }
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
      "Cache-Control": "no-cache",
    });
    fs.createReadStream(filePath).pipe(res);
  });
});

const port = handler.getConfig().PORT;
if (require.main === module) {
  server.listen(port, "127.0.0.1", () => {
    console.log(`ArthaLens LIVE server running at http://localhost:${port}`);
    handler.syncLiveData(true).catch(() => {});
    setInterval(() => handler.syncLiveData(true).catch(() => {}), 10 * 60 * 1000);
  });
}
module.exports = server;
