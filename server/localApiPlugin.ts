import type { Plugin } from "vite";
import type { IncomingMessage, ServerResponse } from "http";
import fs from "fs";
import path from "path";
import crypto from "crypto";

interface DbStore {
  content: Record<string, any[]>;
  enquiries: any[];
  followUps: any[];
}

const DB_FILE = path.resolve(process.cwd(), "data/local-db.json");

function readDb(): DbStore {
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

function writeDb(db: DbStore) {
  const dir = path.dirname(DB_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf8");
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.end(JSON.stringify(body));
}

function readBodyBuffer(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function readJsonBody(req: IncomingMessage): Promise<any> {
  const buf = await readBodyBuffer(req);
  if (!buf.length) return {};
  try {
    return JSON.parse(buf.toString("utf8"));
  } catch {
    return {};
  }
}

function parseMultipartFile(buf: Buffer, contentType: string): { filename: string; data: Buffer } | null {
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

function createApiMiddleware() {
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const rawUrl = req.url || "";
    if (/^\/(images|assets|documents|uploads)\//i.test(rawUrl)) {
      res.setHeader("Cache-Control", "public, max-age=86400");
      return next();
    }
    if (!rawUrl.startsWith("/api/")) {
      return next();
    }

    const url = new URL(rawUrl, "http://127.0.0.1");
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

    try {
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
        if (!parsed) {
          return sendJson(res, 400, { error: "No file uploaded." });
        }

        const ext = path.extname(parsed.filename).toLowerCase() || ".bin";
        const base = path
          .basename(parsed.filename, ext)
          .replace(/[^a-zA-Z0-9_-]+/g, "-")
          .replace(/^-+|-+$/g, "") || "document";
        const targetName = `${base}-${Date.now()}${ext}`;

        for (const rootDir of ["public/uploads/documents", "dist/uploads/documents"]) {
          const dir = path.resolve(process.cwd(), rootDir);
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
        const onlyVisible =
          url.searchParams.get("only_visible") === "1" || url.searchParams.get("only_visible") === "true";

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

          if (existingIndex >= 0) {
            list[existingIndex] = item;
          } else {
            list.unshift(item);
          }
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

            const statusMap = new Map<string, number>();
            const sourceMap = new Map<string, number>();
            db.enquiries.forEach((e) => {
              statusMap.set(e.status, (statusMap.get(e.status) || 0) + 1);
              sourceMap.set(e.source, (sourceMap.get(e.source) || 0) + 1);
            });

            return sendJson(res, 200, {
              summary: { total, notContacted, followUp, admitted },
              byStatus: Array.from(statusMap.entries()).map(([status, count]) => ({ status, count })),
              bySource: Array.from(sourceMap.entries()).map(([source, count]) => ({ source, count })),
              recent: db.enquiries.slice(0, 6),
            });
          }

          const singleId = (url.searchParams.get("id") || "").trim();
          if (singleId) {
            const enquiry = db.enquiries.find((e) => e.id === singleId);
            if (!enquiry) return sendJson(res, 404, { error: "Enquiry not found." });
            const followUps = db.followUps.filter((f) => f.enquiry_id === singleId);
            return sendJson(res, 200, { enquiry, followUps });
          }

          const source = (url.searchParams.get("source") || "all").trim();
          const status = (url.searchParams.get("status") || "").trim();
          const search = (url.searchParams.get("search") || "").trim().toLowerCase();
          const sort = (url.searchParams.get("sort") || "latest").trim();
          const page = Math.max(1, Number(url.searchParams.get("page") || 1));
          const limit = Math.max(1, Math.min(100, Number(url.searchParams.get("limit") || 15)));

          const filtered = db.enquiries
            .filter((e) => !source || source === "all" || e.source === source)
            .filter((e) => !status || status === "all" || e.status === status)
            .filter((e) => !search || [e.name, e.contact, e.email].join(" ").toLowerCase().includes(search))
            .sort((a, b) => {
              if (sort === "oldest") return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
              if (sort === "name") return String(a.name).localeCompare(String(b.name));
              if (sort === "status") return String(a.status).localeCompare(String(b.status));
              return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
            });

          const offset = (page - 1) * limit;
          return sendJson(res, 200, {
            items: filtered.slice(offset, offset + limit),
            total: filtered.length,
            page,
            totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
          });
        }

        if (method === "POST") {
          const data = await readJsonBody(req);
          const source = String(data.source || "contact").trim();
          const fields = data.fields && typeof data.fields === "object" ? data.fields : data;
          const name = String(fields.name || "").trim();
          const contact = String(fields.contact || fields.phone || fields.mobile || "").trim();
          const email = String(fields.email || "").trim();

          if (!name || !contact) {
            return sendJson(res, 400, { error: "Name and contact number are required." });
          }

          const now = new Date().toISOString();
          const enquiry = {
            id: `enq_${crypto.randomUUID()}`,
            source,
            name,
            contact,
            email,
            status: "Not Contacted",
            first_contacted_at: null,
            next_follow_up_at: null,
            last_follow_up_at: null,
            submitted_data: fields,
            created_at: now,
            updated_at: now,
          };
          db.enquiries.unshift(enquiry);
          writeDb(db);
          return sendJson(res, 200, { success: true, message: "Enquiry submitted successfully.", enquiry });
        }

        if (method === "PATCH") {
          const id = (url.searchParams.get("id") || "").trim();
          if (!id) return sendJson(res, 400, { error: "Enquiry ID is required." });
          const data = await readJsonBody(req);
          const idx = db.enquiries.findIndex((e) => e.id === id);
          if (idx < 0) return sendJson(res, 404, { error: "Enquiry not found." });

          const now = new Date().toISOString();
          const enquiry = db.enquiries[idx];
          enquiry.status = data.status || enquiry.status;
          enquiry.first_contacted_at = data.first_contacted_at || enquiry.first_contacted_at || now;
          enquiry.next_follow_up_at = data.next_follow_up_at ?? enquiry.next_follow_up_at;
          enquiry.last_follow_up_at = now;
          enquiry.updated_at = now;

          if (data.remarks || data.next_follow_up_at) {
            db.followUps.push({
              id: `fu_${crypto.randomUUID()}`,
              enquiry_id: id,
              status: enquiry.status,
              remarks: String(data.remarks || ""),
              next_follow_up_at: data.next_follow_up_at || null,
              created_at: now,
            });
          }

          writeDb(db);
          return sendJson(res, 200, {
            enquiry,
            followUps: db.followUps.filter((f) => f.enquiry_id === id),
          });
        }

        if (method === "DELETE") {
          const id = (url.searchParams.get("id") || "").trim();
          if (!id) return sendJson(res, 400, { error: "Enquiry ID is required." });
          db.enquiries = db.enquiries.filter((e) => e.id !== id);
          db.followUps = db.followUps.filter((f) => f.enquiry_id !== id);
          writeDb(db);
          return sendJson(res, 200, { success: true, deleted: id });
        }

        return sendJson(res, 405, { error: "Method not allowed." });
      }

      return next();
    } catch (err: any) {
      return sendJson(res, 500, { error: err?.message || "Internal server error" });
    }
  };
}

export function localApiPlugin(): Plugin {
  return {
    name: "sjrps-local-api",
    configureServer(server) {
      server.middlewares.use(createApiMiddleware());
    },
    configurePreviewServer(server) {
      server.middlewares.use(createApiMiddleware());
    },
  };
}
