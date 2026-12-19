import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { query } from "./query.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(__dirname, "..", "web");

export interface ServerOptions {
  dbPath: string;
  port?: number;
}

export function startServer(opts: ServerOptions): http.Server {
  const { dbPath, port = 4173 } = opts;

  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? "/", `http://localhost:${port}`);

    if (url.pathname === "/api/search") {
      const q = url.searchParams.get("q") ?? "";
      if (!q) {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "missing q" }));
        return;
      }
      try {
        const start = performance.now();
        const result = query(dbPath, q);
        const ms = performance.now() - start;
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ ...result, ms }));
      } catch (e) {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: String(e) }));
      }
      return;
    }

    // Static files.
    const filePath =
      url.pathname === "/" ? path.join(webDir, "index.html") : path.join(webDir, url.pathname);
    if (filePath.startsWith(webDir) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath);
      const type =
        ext === ".html" ? "text/html" : ext === ".js" ? "text/javascript" : ext === ".css" ? "text/css" : "application/octet-stream";
      res.writeHead(200, { "content-type": type });
      fs.createReadStream(filePath).pipe(res);
      return;
    }

    res.writeHead(404);
    res.end("not found");
  });

  server.listen(port, () => {
    console.log(`loomsearch server: http://localhost:${port}  (db: ${dbPath})`);
  });
  return server;
}
