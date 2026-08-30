const DEFAULT_CONFIG = {
  thresholds: { A: 90, B: 75, C: 60 },
  qrUrl: null,
  updatedAt: null,
};

let memoryConfig = structuredClone(DEFAULT_CONFIG);
let memoryQr = null;

const jsonHeaders = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: jsonHeaders });
}

async function ensureSettings(env) {
  if (!env.DB) return memoryConfig;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      thresholds TEXT NOT NULL,
      qr_updated INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    )`),
    env.DB.prepare("INSERT OR IGNORE INTO settings (id, thresholds, qr_updated, updated_at) VALUES (1, ?, 0, ?)")
      .bind(JSON.stringify(DEFAULT_CONFIG.thresholds), new Date(0).toISOString()),
  ]);
  const row = await env.DB.prepare("SELECT thresholds, qr_updated, updated_at FROM settings WHERE id = 1").first();
  return {
    thresholds: JSON.parse(row.thresholds),
    qrUrl: row.qr_updated ? `/api/qr?v=${encodeURIComponent(row.updated_at)}` : null,
    updatedAt: row.updated_at,
  };
}

async function updateThresholds(env, thresholds) {
  const updatedAt = new Date().toISOString();
  if (!env.DB) {
    memoryConfig = { ...memoryConfig, thresholds, updatedAt };
    return memoryConfig;
  }
  await ensureSettings(env);
  await env.DB.prepare("UPDATE settings SET thresholds = ?, updated_at = ? WHERE id = 1")
    .bind(JSON.stringify(thresholds), updatedAt)
    .run();
  return ensureSettings(env);
}

async function markQrUpdated(env) {
  const updatedAt = new Date().toISOString();
  if (!env.DB) {
    memoryConfig = { ...memoryConfig, qrUrl: `/api/qr?v=${encodeURIComponent(updatedAt)}`, updatedAt };
    return memoryConfig;
  }
  await ensureSettings(env);
  await env.DB.prepare("UPDATE settings SET qr_updated = 1, updated_at = ? WHERE id = 1")
    .bind(updatedAt)
    .run();
  return ensureSettings(env);
}

async function markQrCleared(env) {
  const updatedAt = new Date().toISOString();
  if (!env.DB) {
    memoryQr = null;
    memoryConfig = { ...memoryConfig, qrUrl: null, updatedAt };
    return memoryConfig;
  }
  await ensureSettings(env);
  await env.DB.prepare("UPDATE settings SET qr_updated = 0, updated_at = ? WHERE id = 1")
    .bind(updatedAt)
    .run();
  return ensureSettings(env);
}

function isValidThresholds(value) {
  return value && [value.A, value.B, value.C].every((item) => Number.isFinite(item) && item >= 0 && item <= 100)
    && value.A > value.B && value.B > value.C;
}

function isAdmin(request, env) {
  const expected = env.ADMIN_KEY;
  if (!expected) return false;
  return request.headers.get("authorization") === `Bearer ${expected}`;
}

async function handleApi(request, env, url) {
  if (url.pathname === "/api/config" && request.method === "GET") {
    return json(await ensureSettings(env));
  }

  if (url.pathname === "/api/qr" && request.method === "GET") {
    const object = env.QR_BUCKET ? await env.QR_BUCKET.get("settings/current-qr") : memoryQr;
    if (!object) return new Response("Not found", { status: 404 });
    const headers = new Headers({ "cache-control": "public, max-age=300" });
    if (object.httpMetadata?.contentType) headers.set("content-type", object.httpMetadata.contentType);
    else headers.set("content-type", object.contentType || "image/png");
    return new Response(object.body || object.bytes, { headers });
  }

  if (!url.pathname.startsWith("/api/admin/")) return null;
  if (!env.ADMIN_KEY) return json({ error: "管理端尚未配置口令，请联系站点所有者。" }, 503);
  if (!isAdmin(request, env)) return json({ error: "管理口令不正确。" }, 401);

  if (url.pathname === "/api/admin/config" && request.method === "GET") {
    return json(await ensureSettings(env));
  }

  if (url.pathname === "/api/admin/config" && request.method === "PUT") {
    const payload = await request.json().catch(() => null);
    if (!isValidThresholds(payload?.thresholds)) return json({ error: "评分标准无效，请确保 A > B > C 且均在 0—100 之间。" }, 400);
    return json(await updateThresholds(env, payload.thresholds));
  }

  if (url.pathname === "/api/admin/qr" && request.method === "POST") {
    const contentType = request.headers.get("content-type") || "";
    if (!/^image\/(png|jpeg|webp)$/.test(contentType)) return json({ error: "仅支持 PNG、JPG 或 WebP 图片。" }, 415);
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength > 3 * 1024 * 1024) return json({ error: "二维码图片不能超过 3MB。" }, 413);
    if (env.QR_BUCKET) {
      await env.QR_BUCKET.put("settings/current-qr", bytes, { httpMetadata: { contentType } });
    } else {
      memoryQr = { bytes, contentType };
    }
    return json(await markQrUpdated(env));
  }

  if (url.pathname === "/api/admin/qr" && request.method === "DELETE") {
    if (env.QR_BUCKET) await env.QR_BUCKET.delete("settings/current-qr");
    return json(await markQrCleared(env));
  }

  return json({ error: "接口不存在。" }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const apiResponse = await handleApi(request, env, url);
    if (apiResponse) return apiResponse;

    const response = await env.ASSETS.fetch(request);
    const acceptsHtml = request.headers.get("accept")?.includes("text/html");

    if (response.status !== 404 || !acceptsHtml || !["GET", "HEAD"].includes(request.method)) {
      return response;
    }

    const indexUrl = new URL(request.url);
    indexUrl.pathname = "/index.html";
    indexUrl.search = "";
    return env.ASSETS.fetch(new Request(indexUrl, request));
  },
};
