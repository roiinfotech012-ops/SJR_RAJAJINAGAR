import http from "http";
import https from "https";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const DIST_DIR = path.join(ROOT_DIR, "dist");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");
const DB_FILE = path.join(ROOT_DIR, "data", "local-db.json");

function loadDotEnv() {
  const envPath = path.join(ROOT_DIR, ".env");
  const parsed = {};
  try {
    if (!fs.existsSync(envPath)) return parsed;
    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      parsed[key] = val;
    }
  } catch {}
  return parsed;
}

const fileEnv = loadDotEnv();
const getEnv = (key, fallback = "") => process.env[key] ?? fileEnv[key] ?? fallback;

const PORT = Number(getEnv("PORT") || getEnv("VITE_PORT") || 5173);
const PROXY_PORT = getEnv("PROXY_PORT") || getEnv("VITE_PROXY_PORT");
const PROXY_TARGET = getEnv("PROXY_TARGET") || getEnv("VITE_PROXY_TARGET") || (PROXY_PORT ? `http://localhost:${PROXY_PORT}` : "");
const rawAllowed = getEnv("ALLOWED_HOSTS") || getEnv("VITE_ALLOWED_HOSTS");
const allowedHosts =
  !rawAllowed || rawAllowed === "true" || rawAllowed === "*"
    ? true
    : rawAllowed.split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".pdf": "application/pdf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
};

function readDb() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
      return {
        content: parsed.content || {},
        enquiries: Array.isArray(parsed.enquiries) ? parsed.enquiries : [],
        followUps: Array.isArray(parsed.followUps) ? parsed.followUps : [],
      };
    }
  } catch {}
  return { content: {}, enquiries: [], followUps: [] };
}

function writeDb(db) {
  const dir = path.dirname(DB_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf8");
}

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.end(JSON.stringify(body));
}

function readBodyBuffer(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function readJsonBody(req) {
  const buf = await readBodyBuffer(req);
  if (!buf.length) return {};
  try {
    return JSON.parse(buf.toString("utf8"));
  } catch {
    return {};
  }
}

function parseMultipartFile(buf, contentType) {
  const match = contentType.match(/boundary=([^\s;]+)/i);
  if (!match) return null;
  const boundary = match[1].replace(/^"|"$/g, "");
  const boundaryBuf = Buffer.from(`--${boundary}`);
  const headerSep = Buffer.from("\r\n\r\n");

  let start = buf.indexOf(boundaryBuf);
  while (start !== -1) {
    const headerStart = start + boundaryBuf.length + 2;
    const headerEnd = buf.indexOf(headerSep, headerStart);
    if (headerEnd === -1) break;

    const headersStr = buf.slice(headerStart, headerEnd).toString("utf8");
    const nextBoundary = buf.indexOf(boundaryBuf, headerEnd + 4);
    if (nextBoundary === -1) break;

    const filenameMatch = headersStr.match(/filename="([^"]+)"/i);
    if (filenameMatch) {
      const fileData = buf.slice(headerEnd + 4, nextBoundary - 2);
      return { filename: path.basename(filenameMatch[1]), data: fileData };
    }
    start = nextBoundary;
  }
  return null;
}

function proxyRequest(req, res) {
  const targetUrl = new URL(req.url || "/", PROXY_TARGET);
  const client = targetUrl.protocol === "https:" ? https : http;
  const proxyReq = client.request(
    targetUrl,
    {
      method: req.method,
      headers: { ...req.headers, host: targetUrl.host },
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
      proxyRes.pipe(res);
    }
  );
  proxyReq.on("error", () => sendJson(res, 502, { error: "Upstream proxy unavailable." }));
  req.pipe(proxyReq);
}

async function handleApi(req, res, url) {
  if (PROXY_TARGET) {
    return proxyRequest(req, res);
  }

  const pathname = url.pathname;
  const method = (req.method || "GET").toUpperCase();

  if (method === "OPTIONS") {
    res.statusCode = 200;
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.end();
    return;
  }

  if (pathname === "/api/test_db.php") {
    return sendJson(res, 200, {
      status: "success",
      message: "Local shared API storage active!",
      host: "127.0.0.1",
    });
  }

  if (pathname === "/api/upload.php" && method === "POST") {
    const buf = await readBodyBuffer(req);
    const ct = String(req.headers["content-type"] || "");
    const parsed = parseMultipartFile(buf, ct);
    if (!parsed) return sendJson(res, 400, { error: "No file uploaded." });

    const ext = path.extname(parsed.filename).toLowerCase() || ".bin";
    const base =
      path.basename(parsed.filename, ext).replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "document";
    const targetName = `${base}-${Date.now()}${ext}`;

    for (const rootDir of ["public/uploads/documents", "dist/uploads/documents"]) {
      const dir = path.join(ROOT_DIR, rootDir);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, targetName), parsed.data);
    }

    return sendJson(res, 200, {
      success: true,
      url: `/uploads/documents/${targetName}`,
      filename: parsed.filename,
      size: parsed.data.length,
    });
  }

  if (pathname === "/api/content.php") {
    const type = (url.searchParams.get("type") || "gallery").trim();
    const limit = Number(url.searchParams.get("limit") || 500);
    const onlyVisible = url.searchParams.get("only_visible") === "1" || url.searchParams.get("only_visible") === "true";

    const db = readDb();
    const list = Array.isArray(db.content[type]) ? db.content[type] : [];

    if (method === "GET") {
      const filtered = (onlyVisible ? list.filter((item) => item.is_visible !== false) : list)
        .slice()
        .sort((a, b) => {
          const ca = new Date(a.updated_at || a.created_at || 0).getTime() || 0;
          const cb = new Date(b.updated_at || b.created_at || 0).getTime() || 0;
          if (ca !== cb) return cb - ca;
          return (a.display_order || 0) - (b.display_order || 0);
        })
        .slice(0, limit);
      return sendJson(res, 200, { items: filtered, total: filtered.length });
    }

    if (method === "POST" || method === "PATCH") {
      const data = await readJsonBody(req);
      const idParam = (url.searchParams.get("id") || "").trim();
      const id = idParam || (data.id ? String(data.id).trim() : `${type}_${crypto.randomUUID()}`);
      const now = new Date().toISOString();
      const existingIndex = list.findIndex((item) => item.id === id);
      const existing = existingIndex >= 0 ? list[existingIndex] : null;

      const item = {
        id,
        type,
        title: String(data.title || existing?.title || "Untitled").trim(),
        subtitle: String(data.subtitle ?? existing?.subtitle ?? ""),
        body: String(data.body ?? existing?.body ?? ""),
        image_url: String(data.image_url ?? existing?.image_url ?? ""),
        category: String(data.category ?? existing?.category ?? ""),
        published_at: data.published_at ?? existing?.published_at ?? null,
        is_visible: data.is_visible !== undefined ? Boolean(data.is_visible) : existing?.is_visible ?? true,
        display_order: Number(data.display_order ?? existing?.display_order ?? 0),
        fields: data.fields && typeof data.fields === "object" ? data.fields : existing?.fields || {},
        created_at: existing?.created_at || now,
        updated_at: now,
      };

      if (existingIndex >= 0) list[existingIndex] = item;
      else list.unshift(item);

      db.content[type] = list;
      writeDb(db);
      return sendJson(res, 200, { success: true, id, item });
    }

    if (method === "DELETE") {
      const id = (url.searchParams.get("id") || "").trim();
      if (!id) return sendJson(res, 400, { error: "ID is required for deletion." });
      db.content[type] = list.filter((item) => item.id !== id);
      writeDb(db);
      return sendJson(res, 200, { success: true, deleted: id });
    }

    return sendJson(res, 405, { error: "Method not allowed." });
  }

  if (pathname === "/api/enquiries.php") {
    const db = readDb();

    if (method === "GET") {
      if (url.searchParams.get("stats") === "1") {
        const total = db.enquiries.length;
        const notContacted = db.enquiries.filter((e) => e.status === "Not Contacted").length;
        const followUp = db.enquiries.filter((e) => e.status === "Follow Up").length;
        const admitted = db.enquiries.filter((e) => e.status === "Admitted").length;

        const statusMap = new Map();
        const sourceMap = new Map();
        db.enquiries.forEach((e) => {
          statusMap.set(e.status, (statusMap.get(e.status) || 0) + 1);
          sourceMap.set(e.source, (sourceMap.get(e.source) || 0) + 1);
        });

        return sendJson(res, 200, {
          total,
          notContacted,
          followUp,
          admitted,
          byStatus: Array.from(statusMap.entries()).map(([status, count]) => ({ status, count })),
          bySource: Array.from(sourceMap.entries()).map(([source, count]) => ({ source, count })),
          recent: db.enquiries.slice(0, 6),
        });
      }

      const id = (url.searchParams.get("id") || "").trim();
      if (id) {
        const enquiry = db.enquiries.find((e) => e.id === id);
        if (!enquiry) return sendJson(res, 404, { error: "Enquiry not found." });
        const followUps = db.followUps.filter((f) => f.enquiry_id === id);
        return sendJson(res, 200, { enquiry, followUps });
      }

      const source = (url.searchParams.get("source") || "").trim();
      const status = (url.searchParams.get("status") || "").trim();
      const search = (url.searchParams.get("search") || "").trim().toLowerCase();

      const items = db.enquiries.filter((e) => {
        if (source && e.source !== source) return false;
        if (status && e.status !== status) return false;
        if (!search) return true;
        return [e.name, e.contact, e.email, e.student_name, e.class_applied, e.message]
          .join(" ")
          .toLowerCase()
          .includes(search);
      });

      return sendJson(res, 200, { items, total: items.length });
    }

    if (method === "POST") {
      const data = await readJsonBody(req);
      if (data.action === "followup") {
        const enquiryId = String(data.enquiry_id || "").trim();
        const note = String(data.note || "").trim();
        const nextStatus = String(data.status || "").trim();
        const idx = db.enquiries.findIndex((e) => e.id === enquiryId);
        if (idx < 0) return sendJson(res, 404, { error: "Enquiry not found." });
        if (!note) return sendJson(res, 400, { error: "Follow-up note is required." });

        const now = new Date().toISOString();
        const fu = { id: `fu_${crypto.randomUUID()}`, enquiry_id: enquiryId, note, created_by: "admin", created_at: now };
        db.followUps.push(fu);
        if (nextStatus) db.enquiries[idx].status = nextStatus;
        db.enquiries[idx].updated_at = now;
        writeDb(db);
        return sendJson(res, 200, { success: true, enquiry: db.enquiries[idx], followUp: fu });
      }

      const fields = data.fields || data;
      const source = String(data.source || "contact").trim() || "contact";
      const name = String(fields.name || fields.parentName || fields.fullName || "").trim();
      const contact = String(fields.contact || fields.phone || fields.mobile || fields.mobileNumber || "").trim();
      const email = String(fields.email || "").trim();
      const student_name = String(fields.studentName || fields.childName || "").trim();
      const class_applied = String(fields.classApplying || fields.grade || fields.className || "").trim();
      const message = String(fields.message || fields.notes || fields.remarks || "").trim();
      const now = new Date().toISOString();

      const enquiry = {
        id: `enq_${crypto.randomUUID()}`,
        source,
        name,
        contact,
        email,
        student_name,
        class_applied,
        message,
        status: "Not Contacted",
        fields,
        created_at: now,
        updated_at: now,
      };
      db.enquiries.unshift(enquiry);
      writeDb(db);
      return sendJson(res, 200, { success: true, enquiry });
    }

    if (method === "PATCH") {
      const id = (url.searchParams.get("id") || "").trim();
      const data = await readJsonBody(req);
      const idx = db.enquiries.findIndex((e) => e.id === id);
      if (idx < 0) return sendJson(res, 404, { error: "Enquiry not found." });
      if (data.status) db.enquiries[idx].status = String(data.status);
      db.enquiries[idx].updated_at = new Date().toISOString();
      writeDb(db);
      return sendJson(res, 200, { success: true, enquiry: db.enquiries[idx] });
    }

    if (method === "DELETE") {
      const id = (url.searchParams.get("id") || "").trim();
      db.enquiries = db.enquiries.filter((e) => e.id !== id);
      db.followUps = db.followUps.filter((f) => f.enquiry_id !== id);
      writeDb(db);
      return sendJson(res, 200, { success: true, deleted: id });
    }
  }

  return sendJson(res, 404, { error: "API endpoint not found." });
}

function resolveStaticFile(pathname) {
  let decoded = "/";
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    decoded = pathname;
  }
  const safeRel = path.normalize(decoded).replace(/^(\.\.[/\\])+/, "").replace(/^[/\\]+/, "");
  if (!safeRel) return null;

  for (const baseDir of [DIST_DIR, PUBLIC_DIR]) {
    const candidate = path.join(baseDir, safeRel);
    if (candidate.startsWith(baseDir) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

function serveFile(req, res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || "application/octet-stream";
  const stat = fs.statSync(filePath);
  const isMediaOrAsset = /\.(jpg|jpeg|png|gif|webp|svg|ico|css|js|mjs|woff|woff2|ttf|pdf|mp4|webm)$/i.test(ext);

  res.setHeader("Content-Type", mime);
  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Cache-Control", isMediaOrAsset ? "public, max-age=86400" : "no-cache");

  const range = req.headers.range;
  if (range) {
    const match = range.match(/bytes=(\d+)-(\d*)/);
    if (match) {
      const start = parseInt(match[1], 10);
      const end = match[2] ? parseInt(match[2], 10) : stat.size - 1;
      if (start < stat.size && end < stat.size && start <= end) {
        res.statusCode = 206;
        res.setHeader("Content-Range", `bytes ${start}-${end}/${stat.size}`);
        res.setHeader("Content-Length", end - start + 1);
        return fs.createReadStream(filePath, { start, end }).pipe(res);
      }
    }
  }

  res.statusCode = 200;
  res.setHeader("Content-Length", stat.size);
  if ((req.method || "GET").toUpperCase() === "HEAD") {
    return res.end();
  }
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const rawHost = String(req.headers.host || "").split(":")[0].toLowerCase();
    if (allowedHosts !== true && rawHost && !allowedHosts.includes(rawHost)) {
      res.statusCode = 403;
      return res.end(`Blocked request. This host ("${rawHost}") is not allowed.`);
    }

    const url = new URL(req.url || "/", `http://${req.headers.host || "127.0.0.1"}`);
    if (url.pathname.startsWith("/api/")) {
      return await handleApi(req, res, url);
    }

    const staticFile = resolveStaticFile(url.pathname);
    if (staticFile) {
      return serveFile(req, res, staticFile);
    }

    // Do not serve index.html for missing static asset paths
    if (/\.(jpg|jpeg|png|gif|webp|svg|ico|css|js|mjs|mp4|webm|pdf|woff|woff2|ttf|json)$/i.test(url.pathname)) {
      res.statusCode = 404;
      return res.end("Not Found");
    }

    const indexHtml = path.join(DIST_DIR, "index.html");
    if (fs.existsSync(indexHtml)) {
      return serveFile(req, res, indexHtml);
    }

    res.statusCode = 500;
    res.end("Production build not found. Run npm run build first.");
  } catch (err) {
    res.statusCode = 500;
    res.end(err instanceof Error ? err.message : "Server error");
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`SJRPS Rajajinagar production server listening on http://localhost:${PORT}/`);
});
