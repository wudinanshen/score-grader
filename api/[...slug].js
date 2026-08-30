import { readFileSync } from "fs";
import { join } from "path";

const DEFAULT_CONFIG = {
  thresholds: { A: 90, B: 75, C: 60 },
  qrUrl: null,
  updatedAt: null,
};

// 内存存储（Serverless 冷启动会重置，但对小项目够用）
let memoryConfig = structuredClone(DEFAULT_CONFIG);
let memoryQr = null;

const jsonHeaders = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: jsonHeaders });
}

function isAdmin(request) {
  const adminKey = process.env.ADMIN_KEY;
  if (!adminKey) return false;
  return request.headers.get("authorization") === `Bearer ${adminKey}`;
}

function isValidThresholds(value) {
  return (
    value &&
    [value.A, value.B, value.C].every(
      (item) => Number.isFinite(item) && item >= 0 && item <= 100
    ) &&
    value.A > value.B &&
    value.B > value.C
  );
}

export default async function handler(request) {
  const url = new URL(request.url);
  // Vercel 把所有请求路由到这个函数，path 是 /api/...
  const path = url.pathname;

  // GET /api/config - 公开配置
  if (path === "/api/config" && request.method === "GET") {
    return json(memoryConfig);
  }

  // GET /api/qr - 获取二维码图片
  if (path === "/api/qr" && request.method === "GET") {
    if (!memoryQr) return new Response("Not found", { status: 404 });
    const headers = new Headers({
      "cache-control": "public, max-age=300",
      "content-type": memoryQr.contentType || "image/png",
    });
    return new Response(memoryQr.bytes, { headers });
  }

  // 管理端接口
  if (!path.startsWith("/api/admin/")) {
    return json({ error: "接口不存在" }, 404);
  }

  const adminKey = process.env.ADMIN_KEY;
  if (!adminKey) {
    return json({ error: "管理端尚未配置口令，请联系站点所有者。" }, 503);
  }
  if (!isAdmin(request)) {
    return json({ error: "管理口令不正确。" }, 401);
  }

  // GET /api/admin/config
  if (path === "/api/admin/config" && request.method === "GET") {
    return json(memoryConfig);
  }

  // PUT /api/admin/config - 更新阈值
  if (path === "/api/admin/config" && request.method === "PUT") {
    const payload = await request.json().catch(() => null);
    if (!isValidThresholds(payload?.thresholds)) {
      return json(
        { error: "评分标准无效，请确保 A > B > C 且均在 0—100 之间。" },
        400
      );
    }
    const updatedAt = new Date().toISOString();
    memoryConfig = { ...memoryConfig, thresholds: payload.thresholds, updatedAt };
    return json(memoryConfig);
  }

  // POST /api/admin/qr - 上传二维码
  if (path === "/api/admin/qr" && request.method === "POST") {
    const contentType = request.headers.get("content-type") || "";
    if (!/^image\/(png|jpeg|webp)$/.test(contentType)) {
      return json({ error: "仅支持 PNG、JPG 或 WebP 图片。" }, 415);
    }
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength > 3 * 1024 * 1024) {
      return json({ error: "二维码图片不能超过 3MB。" }, 413);
    }
    memoryQr = { bytes, contentType };
    const updatedAt = new Date().toISOString();
    memoryConfig = {
      ...memoryConfig,
      qrUrl: `/api/qr?v=${encodeURIComponent(updatedAt)}`,
      updatedAt,
    };
    return json(memoryConfig);
  }

  // DELETE /api/admin/qr - 恢复默认二维码
  if (path === "/api/admin/qr" && request.method === "DELETE") {
    memoryQr = null;
    const updatedAt = new Date().toISOString();
    memoryConfig = { ...memoryConfig, qrUrl: null, updatedAt };
    return json(memoryConfig);
  }

  return json({ error: "接口不存在" }, 404);
}
