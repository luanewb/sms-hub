import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist");
const port = Number(process.env.PORT ?? 8090);

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".ttf": "font/ttf"
};

function resolveFile(urlPath) {
  const cleanPath = decodeURIComponent(urlPath.split("?")[0] ?? "/");
  const requested = path.normalize(path.join(root, cleanPath));
  if (!requested.startsWith(root)) return null;

  if (existsSync(requested) && statSync(requested).isFile()) return requested;
  return path.join(root, "index.html");
}

createServer((req, res) => {
  const file = resolveFile(req.url ?? "/");
  if (!file || !existsSync(file)) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }

  res.writeHead(200, {
    "Content-Type": contentTypes[path.extname(file)] ?? "application/octet-stream"
  });
  createReadStream(file).pipe(res);
}).listen(port, () => {
  console.log(`SMS Verify Hub mobile preview running on http://127.0.0.1:${port}`);
});
